package server_test

import (
	"encoding/json"
	"flag"
	"fmt"
	"io/fs"
	"maps"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"github.com/crestai-labs/bochord/api/internal/repo"
	"github.com/crestai-labs/bochord/api/internal/server"
)

const apiReferenceDir = "../../../docs/api"

var updateReference = flag.Bool("update", false, "rewrite docs/api")

// TestAPIReference keeps docs/api the same as the OpenAPI definition.
// `make api-reference` rewrites the pages.
func TestAPIReference(t *testing.T) {
	d := readAPIDefinition(t)
	objects := map[string]string{}
	for definition := range d.Definitions {
		name := objectName(definition)
		if other, ok := objects[name]; ok {
			t.Errorf("%s and %s are both %s in docs/api: give one another name in objectName", definition, other, name)
		}
		objects[name] = definition
	}
	want := apiReference(d)
	files, err := filepath.Glob(filepath.Join(apiReferenceDir, "*.md"))
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		if _, ok := want[filepath.Base(file)]; ok {
			continue
		}
		if !*updateReference {
			t.Errorf("docs/api/%s is not in the API definition: run `make api-reference`", filepath.Base(file))
		} else if err := os.Remove(file); err != nil {
			t.Fatal(err)
		}
	}
	if *updateReference {
		if err := os.MkdirAll(apiReferenceDir, 0o750); err != nil {
			t.Fatal(err)
		}
	}
	for name, page := range want {
		if *updateReference {
			if err := os.WriteFile(filepath.Join(apiReferenceDir, name), []byte(page), 0o600); err != nil {
				t.Fatal(err)
			}
			continue
		}
		got, err := fs.ReadFile(os.DirFS(apiReferenceDir), name)
		if err != nil || string(got) != page {
			t.Errorf("docs/api/%s is out of date: run `make api-reference`", name)
		}
	}
}

// TestAPIDefinitionRoutes fails for a route under /v1 without annotations, and
// for annotations of a route that the server does not have.
func TestAPIDefinitionRoutes(t *testing.T) {
	engine, ok := server.New(server.Config{Environment: "test"},
		server.WithRepository(struct{ repo.Repository }{}),
		server.WithAuthenticator(testPrincipalAuth{}),
	).Handler().(*gin.Engine)
	if !ok {
		t.Fatal("the handler of the server is not a gin engine")
	}
	parameter := regexp.MustCompile(`:(\w+)`)
	routes := map[string]bool{}
	for _, r := range engine.Routes() {
		routes[r.Method+" "+parameter.ReplaceAllString(r.Path, "{$1}")] = true
	}
	defined := map[string]bool{}
	for _, op := range readAPIDefinition(t).operations() {
		defined[op.name()] = true
		if !routes[op.name()] {
			t.Errorf("%s is in the API definition, but the server has no such route", op.name())
		}
	}
	for route := range routes {
		if strings.Contains(route, " /v1/") && !defined[route] {
			t.Errorf("%s has no annotations, so the API definition lacks it", route)
		}
	}
}

// The parts of the OpenAPI 2.0 definition that the reference shows.
type apiDefinition struct {
	Paths       map[string]map[string]*apiOperation `json:"paths"`
	Definitions map[string]apiSchema                `json:"definitions"`
}

type apiOperation struct {
	Method, Path string
	Tags         []string               `json:"tags"`
	Summary      string                 `json:"summary"`
	Description  string                 `json:"description"`
	Deprecated   bool                   `json:"deprecated"`
	Security     []map[string][]string  `json:"security"`
	Consumes     []string               `json:"consumes"`
	Produces     []string               `json:"produces"`
	Parameters   []apiParameter         `json:"parameters"`
	Responses    map[string]apiResponse `json:"responses"`
}

type apiParameter struct {
	apiSchema

	Name     string     `json:"name"`
	In       string     `json:"in"`
	Required bool       `json:"required"`
	Schema   *apiSchema `json:"schema"`
}

type apiResponse struct {
	Description string               `json:"description"`
	Schema      *apiSchema           `json:"schema"`
	Headers     map[string]apiSchema `json:"headers"`
}

type apiSchema struct {
	Ref                  string               `json:"$ref"`
	Type                 string               `json:"type"`
	Description          string               `json:"description"`
	Enum                 []any                `json:"enum"`
	Items                *apiSchema           `json:"items"`
	AllOf                []apiSchema          `json:"allOf"`
	Properties           map[string]apiSchema `json:"properties"`
	AdditionalProperties json.RawMessage      `json:"additionalProperties"`
}

func readAPIDefinition(t *testing.T) apiDefinition {
	t.Helper()
	b, err := os.ReadFile("docs/swagger.json")
	if err != nil {
		t.Fatal(err)
	}
	var d apiDefinition
	if err := json.Unmarshal(b, &d); err != nil {
		t.Fatal(err)
	}
	return d
}

func (op *apiOperation) name() string { return op.Method + " " + op.Path }

// operations gives every operation by path, and then by method.
func (d apiDefinition) operations() []*apiOperation {
	var all []*apiOperation
	for _, path := range slices.Sorted(maps.Keys(d.Paths)) {
		for _, method := range []string{"get", "post", "put", "patch", "delete"} {
			if op := d.Paths[path][method]; op != nil {
				op.Method, op.Path = strings.ToUpper(method), path
				all = append(all, op)
			}
		}
	}
	return all
}

// apiReference gives the pages by file name: one for each tag, one that lists
// every endpoint, and one for the objects.
func apiReference(d apiDefinition) map[string]string {
	tags := map[string][]*apiOperation{}
	for _, op := range d.operations() {
		tags[op.Tags[0]] = append(tags[op.Tags[0]], op)
	}
	pages := map[string]string{"objects.md": objectsPage(d)}
	index := newReferencePage("All endpoints")
	for _, tag := range slices.Sorted(maps.Keys(tags)) {
		page := newReferencePage(tagTitle(tag))
		fmt.Fprintf(index, "\n## %s\n\n| Endpoint | Summary |\n| --- | --- |\n", tagTitle(tag))
		for _, op := range tags[tag] {
			writeOperation(page, op)
			summary := op.Summary
			if op.Deprecated {
				summary += " (deprecated)"
			}
			fmt.Fprintf(index, "| [`%s`](%s.md#%s) | %s |\n", op.name(), tag, headingSlug(op.name()), tableText(summary))
		}
		pages[tag+".md"] = page.String()
	}
	pages["endpoints.md"] = index.String()
	return pages
}

func newReferencePage(title string) *strings.Builder {
	var b strings.Builder
	fmt.Fprintf(&b, "# %s\n\n<!-- Generated from the API definition by `make api-reference`. Do not edit. -->\n", title)
	return &b
}

func tagTitle(tag string) string {
	if tag == "kv" {
		return "Key-value data"
	}
	return strings.ToUpper(tag[:1]) + strings.ReplaceAll(tag[1:], "-", " ")
}

func writeOperation(b *strings.Builder, op *apiOperation) {
	fmt.Fprintf(b, "\n## %s\n\n%s.\n", op.name(), markdownText(op.Summary))
	if op.Description != "" {
		b.WriteString("\n" + strings.ReplaceAll(markdownText(op.Description), "\n", "\n\n") + "\n")
	}
	if len(op.Security) == 0 {
		b.WriteString("\nNo sign-in is needed.\n")
	}
	if len(op.Parameters) > 0 {
		b.WriteString("\nParameters:\n\n| Name | In | Type | Required | Description |\n| --- | --- | --- | --- | --- |\n")
	}
	var bodies []apiSchema
	for _, p := range op.Parameters {
		schema, required := p.apiSchema, "No"
		if p.Schema != nil {
			schema = *p.Schema
			if len(schema.Properties) > 0 {
				bodies = append(bodies, schema)
			}
		}
		if p.Required {
			required = "Yes"
		}
		in := p.In
		if in == "formData" {
			in = "form"
		}
		fmt.Fprintf(b, "| `%s` | %s | %s | %s | %s |\n", p.Name, in, schemaType(schema), required, tableText(p.Description))
	}
	for _, body := range bodies {
		b.WriteString("\nFields of the body:\n\n")
		writeFields(b, body)
	}
	if len(op.Consumes) > 0 {
		fmt.Fprintf(b, "\nContent type of the request: %s.\n", codeList(op.Consumes))
	}
	b.WriteString("\nResponses:\n\n| Status | Body | Description |\n| --- | --- | --- |\n")
	for _, code := range slices.Sorted(maps.Keys(op.Responses)) {
		r := op.Responses[code]
		body, description := "", r.Description
		if r.Schema != nil {
			body = schemaType(*r.Schema)
		}
		status := code
		if n, err := strconv.Atoi(code); err == nil {
			status += " " + http.StatusText(n)
			if description == http.StatusText(n) {
				description = ""
			}
		}
		fmt.Fprintf(b, "| %s | %s | %s |\n", status, body, tableText(description))
	}
	if len(op.Produces) > 0 {
		fmt.Fprintf(b, "\nContent type of the response: %s.\n", codeList(op.Produces))
	}
	for _, code := range slices.Sorted(maps.Keys(op.Responses)) {
		headers := op.Responses[code].Headers
		for _, name := range slices.Sorted(maps.Keys(headers)) {
			fmt.Fprintf(b, "\nHeader of the %s response: `%s` (%s). %s.\n", code, name, schemaType(headers[name]), markdownText(headers[name].Description))
		}
	}
}

func objectsPage(d apiDefinition) string {
	b := newReferencePage("Objects")
	b.WriteString("\nThe JSON objects of the requests and the responses.\n")
	names := slices.SortedFunc(maps.Keys(d.Definitions), func(a, b string) int {
		return strings.Compare(strings.ToLower(objectName(a)), strings.ToLower(objectName(b)))
	})
	for _, name := range names {
		schema := d.Definitions[name]
		fmt.Fprintf(b, "\n## %s\n\n", objectName(name))
		if schema.Description != "" {
			b.WriteString(markdownText(schema.Description) + "\n\n")
		}
		if len(schema.Properties) > 0 {
			writeFields(b, schema)
		} else {
			fmt.Fprintf(b, "Type: %s.\n", schemaType(schema))
		}
	}
	return b.String()
}

func writeFields(b *strings.Builder, schema apiSchema) {
	b.WriteString("| Field | Type | Description |\n| --- | --- | --- |\n")
	for _, name := range slices.Sorted(maps.Keys(schema.Properties)) {
		field := schema.Properties[name]
		fmt.Fprintf(b, "| `%s` | %s | %s |\n", name, schemaType(field), tableText(field.Description))
	}
}

// schemaType names the type of a schema, with a link for an object.
func schemaType(s apiSchema) string {
	switch {
	case s.Ref != "":
		name := objectName(strings.TrimPrefix(s.Ref, "#/definitions/"))
		return fmt.Sprintf("[%s](objects.md#%s)", name, headingSlug(name))
	case len(s.AllOf) > 0:
		return schemaType(s.AllOf[0])
	case s.Items != nil:
		return "array of " + schemaType(*s.Items)
	case len(s.Enum) > 0:
		values := make([]string, len(s.Enum))
		for i, v := range s.Enum {
			values[i] = fmt.Sprint(v)
		}
		return s.Type + ": " + codeList(values)
	case len(s.AdditionalProperties) > 0:
		var value apiSchema
		if json.Unmarshal(s.AdditionalProperties, &value) == nil && (value.Type != "" || value.Ref != "") {
			return "map of string to " + schemaType(value)
		}
	case s.Type == "":
		return "any"
	}
	return s.Type
}

// objectName drops the Go package of a definition, and names the envelope of a
// list after its items.
func objectName(definition string) string {
	if _, item, ok := strings.Cut(definition, "listResponse-"); ok {
		if _, name, ok := strings.Cut(item, "_"); ok {
			item = name
		}
		return "ListOf" + strings.ToUpper(item[:1]) + item[1:]
	}
	if definition == "server.serviceAccountKey" {
		return "CreatedServiceAccountKey" // repo.ServiceAccountKey has the name
	}
	name := definition[strings.LastIndex(definition, ".")+1:]
	return strings.ToUpper(name[:1]) + name[1:]
}

var slugDropped = regexp.MustCompile(`[^\p{L}\p{N} _-]`)

// headingSlug is the anchor that GitHub and Docusaurus give a heading.
func headingSlug(heading string) string {
	return strings.ReplaceAll(slugDropped.ReplaceAllString(strings.ToLower(heading), ""), " ", "-")
}

var markdownEscapes = strings.NewReplacer(`\`, `\\`, "<", `\<`, "*", `\*`, "[", `\[`, "|", `\|`, "`", "\\`")

func markdownText(s string) string { return markdownEscapes.Replace(strings.TrimSpace(s)) }

func tableText(s string) string { return strings.Join(strings.Fields(markdownText(s)), " ") }

func codeList(values []string) string { return "`" + strings.Join(values, "`, `") + "`" }
