package server_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"slices"
	"testing"

	"github.com/crestai-labs/bochord/api/internal/auth"
)

func TestSearchUsersFindsEveryoneInTheOrg(t *testing.T) {
	org := newTestEnv(t)
	everyone := []string{"Anurag", "Attacker", "Commenter", "Editor", "Owner", "Stranger", "Viewer"}

	for _, tc := range []struct {
		name   string
		env    *testEnv
		caller auth.Principal
		query  string
		want   []string
	}{
		{"full email finds the user", org, fixtureViewer, "stranger@example.com", []string{"Stranger"}},
		{"a partial query finds everyone", org, fixtureStranger, "example", everyone},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rr := do(t, tc.env.h, http.MethodGet, "/v1/users?q="+url.QueryEscape(tc.query), "", map[string]string{
				"X-Test-Principal": principalHeader(tc.caller),
			})
			assertStatus(t, rr, http.StatusOK)
			var out struct {
				Items []auth.Principal `json:"items"`
			}
			if err := json.Unmarshal(rr.Body.Bytes(), &out); err != nil {
				t.Fatalf("decode: %v", err)
			}
			got := make([]string, 0, len(out.Items))
			for _, p := range out.Items {
				got = append(got, p.Name)
			}
			slices.Sort(got)
			if !slices.Equal(got, tc.want) {
				t.Fatalf("names = %v, want %v", got, tc.want)
			}
		})
	}
}
