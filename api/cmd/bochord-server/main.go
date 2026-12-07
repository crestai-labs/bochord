package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/crestai-labs/bochord/api/internal/auth"
	"github.com/crestai-labs/bochord/api/internal/blob"
	"github.com/crestai-labs/bochord/api/internal/db"
	"github.com/crestai-labs/bochord/api/internal/kvevents"
	"github.com/crestai-labs/bochord/api/internal/repo"
	pgrepo "github.com/crestai-labs/bochord/api/internal/repo/postgres"
	"github.com/crestai-labs/bochord/api/internal/server"
	"github.com/crestai-labs/bochord/internal/render"
)

// HTTP server timeouts. WriteTimeout is deliberately absent (zero): the KV
// event stream holds SSE responses open indefinitely, and a write deadline
// would sever them.
const (
	readHeaderTimeout = 10 * time.Second
	readTimeout       = 60 * time.Second
	idleTimeout       = 120 * time.Second
	shutdownTimeout   = 15 * time.Second
)

// @title bochord API
// @version v1
// @description This API powers bochord, a collaborative workspace where agents and people publish self-contained HTML documents, comment on specific text ranges inside them, and publish new versions.
// @BasePath /
// @securityDefinitions.apikey cookieAuth
// @in cookie
// @name bochord_session
// @securityDefinitions.apikey bearerAuth
// @in header
// @name Authorization
func main() {
	slog.SetDefault(slog.New(newLogHandler(os.Stderr)))
	if len(os.Args) > 1 {
		os.Exit(runCommand(context.Background(), os.Args[1:], os.Stdout, os.Stderr))
	}
	if err := run(); err != nil {
		slog.Error("server exiting", slog.Any("error", err))
		os.Exit(1)
	}
}

// newLogHandler picks the log format: human-readable text on a terminal
// (local development), JSON otherwise (production, where logs feed a
// structured pipeline).
func newLogHandler(f *os.File) slog.Handler {
	if info, err := f.Stat(); err == nil && info.Mode()&os.ModeCharDevice != 0 {
		return slog.NewTextHandler(f, nil)
	}
	return slog.NewJSONHandler(f, nil)
}

func run() error {
	if err := server.ValidateEmbeddedBridge(); err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	databaseURL, err := requiredEnv("DATABASE_URL")
	if err != nil {
		return err
	}
	kvEventsMode, err := kvevents.ParseMode(os.Getenv("BOCHORD_KV_EVENTS_MODE"))
	if err != nil {
		return err
	}
	if os.Getenv("BOCHORD_MIGRATE") != "false" {
		if err := db.Migrate(databaseURL); err != nil {
			return err
		}
	}
	blobs, err := newBlobStore(ctx)
	if err != nil {
		return err
	}
	store, err := pgrepo.ConnectWithBlob(ctx, databaseURL, blobs)
	if err != nil {
		return err
	}
	defer store.Close()

	listenerFactory := newKVEventListenerFactory(
		kvEventsMode,
		databaseURL,
		os.Getenv("BOCHORD_KV_EVENTS_LISTENER_DATABASE_URL"),
		store.Pool(),
	)
	kvEvents, err := kvevents.New(ctx, kvevents.Config{Mode: kvEventsMode}, store, listenerFactory)
	if err != nil {
		return err
	}
	defer kvEvents.Close()
	slog.Info("document KV event delivery ready",
		slog.String("requested_mode", string(kvEvents.RequestedMode())),
		slog.String("active_mode", string(kvEvents.ActiveMode())))

	srv, err := newApplicationServer(ctx, store, blobs, kvEvents)
	if err != nil {
		return err
	}
	workerCtx, cancelWorkers := context.WithCancel(ctx)
	var workers sync.WaitGroup
	workers.Go(func() { srv.RunApprovalWebhooks(workerCtx) })
	workers.Go(func() {
		indexSearch(workerCtx, "versions", store.IndexVersions)
		indexSearch(workerCtx, "documents", store.IndexDocuments)
	})
	workers.Go(func() { tendVersions(workerCtx, store) })
	defer func() { cancelWorkers(); workers.Wait() }()
	return serve(ctx, srv.Handler(), srv.CloseStreams, ":"+envOrDefault("BOCHORD_PORT", "8080"), ":"+envOrDefault("BOCHORD_METRICS_PORT", "9090"))
}

// indexSearch gives search data to the versions or documents that were
// created before it existed. After the first run, it finds nothing to do.
func indexSearch(ctx context.Context, items string, index func(context.Context) (int, error)) {
	indexed, err := index(ctx)
	if err != nil && ctx.Err() == nil {
		slog.ErrorContext(ctx, "search indexing stopped", slog.String("items", items), slog.Int("indexed", indexed), slog.Any("error", err))
	} else if indexed > 0 {
		slog.InfoContext(ctx, "indexed for search", slog.String("items", items), slog.Int("indexed", indexed))
	}
}

// tendInterval is how often a server looks for open versions to seal and
// for old operations to take out of the log.
const tendInterval = 30 * time.Second

// tendVersions seals, until ctx ends, the open versions in which the typing
// stopped some time ago, and takes the old operations out of the log. Every
// server runs it: the store locks each document that it seals.
func tendVersions(ctx context.Context, store *pgrepo.Store) {
	ticker := time.NewTicker(tendInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if sealed, err := store.SealIdleVersions(ctx); err != nil && ctx.Err() == nil {
				slog.ErrorContext(ctx, "sealing versions failed", slog.Int("sealed", sealed), slog.Any("error", err))
			}
			if _, _, err := store.DeleteOldOperations(ctx); err != nil && ctx.Err() == nil {
				slog.ErrorContext(ctx, "deleting old operations failed", slog.Any("error", err))
			}
		}
	}
}

// newKVEventListenerFactory returns the interface type, not the concrete
// *kvevents.PostgresListenerFactory: returning a nil concrete pointer here
// would box into a non-nil interface, defeat the broker's nil-factory
// fallback, and panic on Open in the default auto-mode configuration.
func newKVEventListenerFactory(mode kvevents.Mode, databaseURL, configuredListenerURL string, sender kvevents.NotificationSender) kvevents.ListenerFactory {
	listenerURL := strings.TrimSpace(configuredListenerURL)
	switch mode {
	case kvevents.ModeAuto:
		// Auto mode never probes an unknown DATABASE_URL because it may point at
		// a transaction-pooling proxy that cannot safely preserve LISTEN state.
		if listenerURL == "" {
			return nil
		}
	case kvevents.ModeNotify:
		// Forced notify is an explicit operator assertion that DATABASE_URL is
		// safe when no dedicated listener URL is supplied.
		if listenerURL == "" {
			listenerURL = databaseURL
		}
	case kvevents.ModePoll:
		return nil
	}
	return kvevents.NewPostgresListenerFactory(listenerURL, sender)
}

type originSettings struct {
	appOrigin                string
	renderOrigin             string
	renderAllowedHosts       []string
	renderScriptsPerDocument bool
	sessionSecret            string
}

func loadOriginSettings() (originSettings, error) {
	appOrigin, err := requiredEnv("BOCHORD_APP_ORIGIN")
	if err != nil {
		return originSettings{}, err
	}
	if err := validateOrigin("BOCHORD_APP_ORIGIN", appOrigin); err != nil {
		return originSettings{}, err
	}
	renderOrigin, err := requiredEnv("BOCHORD_RENDER_ORIGIN")
	if err != nil {
		return originSettings{}, err
	}
	// A "*" label gives each document a hostname of its own; check one of them.
	if err := validateOrigin("BOCHORD_RENDER_ORIGIN", server.ExpandRenderOrigin(renderOrigin, "d-example")); err != nil {
		return originSettings{}, err
	}
	if err := server.ValidateRenderOrigin(appOrigin, renderOrigin); err != nil {
		if !errors.Is(err, server.ErrUnsafeRenderOrigin) || os.Getenv("BOCHORD_ALLOW_UNSAFE_RENDER_ORIGIN") != "true" {
			return originSettings{}, err
		}
		slog.Warn("UNSAFE: BOCHORD_RENDER_ORIGIN shares a hostname with BOCHORD_APP_ORIGIN; scheme and port do not isolate host-scoped cookies, so uploaded document HTML can script against the app. Never run production like this.",
			slog.String("app_origin", appOrigin),
			slog.String("render_origin", renderOrigin))
	}
	if errors.Is(server.CheckRenderOriginIsolation(renderOrigin), server.ErrSharedRenderOrigin) {
		slog.Warn("BOCHORD_RENDER_ORIGIN is one origin for all documents, so a document can read any other document that its reader can open. Set it to a wildcard such as https://*.render.example.com to give each document a hostname of its own.",
			slog.String("render_origin", renderOrigin))
	}
	sessionSecret := os.Getenv("SESSION_SECRET")
	if len(sessionSecret) < 32 {
		return originSettings{}, errors.New("SESSION_SECRET must be at least 32 bytes")
	}
	renderAllowedHosts, err := render.ParseAllowedHosts(splitCSV(os.Getenv("BOCHORD_RENDER_ALLOWED_HOSTS")))
	if err != nil {
		return originSettings{}, fmt.Errorf("BOCHORD_RENDER_ALLOWED_HOSTS: %w", err)
	}
	perDocument, err := renderScriptsPerDocument(os.Getenv("BOCHORD_RENDER_SCRIPTS"))
	if err != nil {
		return originSettings{}, err
	}
	return originSettings{appOrigin: appOrigin, renderOrigin: renderOrigin, renderAllowedHosts: renderAllowedHosts, renderScriptsPerDocument: perDocument, sessionSecret: sessionSecret}, nil
}

type deploymentSettings struct {
	orgName              string
	allowedOAuthDomains  []string
	defaultDocPermission repo.Role
}

// loadDeploymentSettings reads the org of the deployment. Sign-in is gated to
// the email domains of the org: there is no mode that lets other accounts in.
func loadDeploymentSettings() (deploymentSettings, error) {
	if mode := os.Getenv("BOCHORD_DEPLOYMENT"); mode != "" && mode != "org" {
		return deploymentSettings{}, fmt.Errorf("BOCHORD_DEPLOYMENT=%q is not supported: this server is always an org deployment", mode)
	}
	allowedOAuthDomains := splitCSV(os.Getenv("BOCHORD_ORG_DOMAINS"))
	if len(allowedOAuthDomains) == 0 {
		return deploymentSettings{}, errors.New("BOCHORD_ORG_DOMAINS is required")
	}
	defaultDocPermission, err := loadDefaultDocPermission()
	if err != nil {
		return deploymentSettings{}, err
	}
	return deploymentSettings{
		orgName:              os.Getenv("BOCHORD_ORG_NAME"),
		allowedOAuthDomains:  allowedOAuthDomains,
		defaultDocPermission: defaultDocPermission,
	}, nil
}

// loadDefaultDocPermission parses BOCHORD_DEFAULT_DOC_PERMISSION, the
// server-wide default sharing applied at document create. Unset means
// private.
func loadDefaultDocPermission() (repo.Role, error) {
	raw := os.Getenv("BOCHORD_DEFAULT_DOC_PERMISSION")
	if raw == "" {
		return repo.RoleNone, nil
	}
	role, ok := server.ParseDefaultDocPermission(raw)
	if !ok {
		return repo.RoleNone, fmt.Errorf("BOCHORD_DEFAULT_DOC_PERMISSION must be %q, %q, %q or %q (got %q)", repo.RoleViewer, repo.RoleCommenter, repo.RoleEditor, "private", raw)
	}
	if role == repo.RoleEditor {
		slog.Warn("BOCHORD_DEFAULT_DOC_PERMISSION=editor grants org-wide write access to every newly created document")
	}
	return role, nil
}

func loadOIDC(ctx context.Context, appOrigin string) (auth.OIDC, string, error) {
	settings, err := auth.ResolveOIDCSettings(os.Getenv)
	if err != nil {
		return auth.OIDC{}, "", err
	}
	callbackPath := "/v1/auth/oidc/callback"
	if settings.IssuerURL == auth.GoogleIssuer {
		callbackPath = "/v1/auth/google/callback"
	}
	provider, err := auth.NewOIDC(ctx, auth.OIDCConfig{
		IssuerURL:         settings.IssuerURL,
		InternalIssuerURL: settings.InternalIssuerURL,
		ClientID:          settings.ClientID,
		ClientSecret:      settings.ClientSecret,
		RedirectURL:       appOrigin + callbackPath,
	})
	return provider, settings.ProviderName, err
}

func newApplicationServer(ctx context.Context, store *pgrepo.Store, blobs blob.Store, kvEvents kvevents.Subscriber) (*server.Server, error) {
	origins, err := loadOriginSettings()
	if err != nil {
		return nil, err
	}
	deployment, err := loadDeploymentSettings()
	if err != nil {
		return nil, err
	}
	labelsEnabled, err := boolEnv("BOCHORD_LABELS_ENABLED", false)
	if err != nil {
		return nil, err
	}
	oidcProvider, providerName, err := loadOIDC(ctx, origins.appOrigin)
	if err != nil {
		return nil, err
	}
	approvalWebhook, err := loadApprovalWebhook()
	if err != nil {
		return nil, err
	}
	options := []server.Option{
		server.WithRepository(store),
		server.WithDocumentKVEvents(kvEvents),
		server.WithAuthenticator(auth.DBAuthenticator{Resolver: store, SessionSecret: origins.sessionSecret, SessionCookieName: server.SessionCookieName(origins.appOrigin)}),
		server.WithStateStore(auth.NewPostgresStateStore(store.Pool())),
		server.WithReadinessCheck("postgres", store.Ping),
	}
	if pinger, ok := blobs.(blob.Pinger); ok {
		options = append(options, server.WithReadinessCheck("blob", pinger.Ping))
	}
	if approvalWebhook != nil {
		store.EnableApprovalEvents(origins.appOrigin)
		options = append(options, server.WithApprovalWebhook(*approvalWebhook))
	}
	return server.New(server.Config{
		Environment:              server.EnvProduction,
		AppOrigin:                origins.appOrigin,
		RenderOrigin:             origins.renderOrigin,
		PreviousOrigins:          splitCSV(os.Getenv("BOCHORD_PREVIOUS_ORIGINS")),
		RenderAllowedHosts:       origins.renderAllowedHosts,
		RenderScriptsPerDocument: origins.renderScriptsPerDocument,
		OIDC:                     oidcProvider,
		PreviousOIDCIssuers:      splitCSV(os.Getenv("BOCHORD_OIDC_PREVIOUS_ISSUER_URLS")),
		OIDCProviderName:         providerName,
		SessionSecret:            origins.sessionSecret,
		AllowedOAuthDomains:      deployment.allowedOAuthDomains,
		OrgName:                  deployment.orgName,
		DefaultDocPermission:     deployment.defaultDocPermission,
		AdminEmails:              splitCSV(os.Getenv("BOCHORD_ADMIN_EMAILS")),
		DisableLabels:            !labelsEnabled,
	}, options...), nil
}

// serve runs the app until ctx ends. closeStreams ends the open event
// streams when the app shuts down: Shutdown does not wait for a WebSocket,
// and an SSE stream would hold the drain until shutdownTimeout.
func serve(ctx context.Context, handler http.Handler, closeStreams func(), addr, metricsAddr string) error {
	appServer := &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: readHeaderTimeout,
		ReadTimeout:       readTimeout,
		IdleTimeout:       idleTimeout,
	}
	appServer.RegisterOnShutdown(closeStreams)
	// Prometheus metrics get a separate listener so /metrics stays off the
	// public app port (expose only addr publicly; scrape metricsAddr over
	// private networking).
	metricsServer := &http.Server{
		Addr:              metricsAddr,
		Handler:           server.MetricsHandler(),
		ReadHeaderTimeout: readHeaderTimeout,
		ReadTimeout:       readTimeout,
		IdleTimeout:       idleTimeout,
	}

	serverErr := make(chan error, 2)
	var serverWG sync.WaitGroup
	serverWG.Add(2)
	go func() {
		defer serverWG.Done()
		slog.Info("metrics listening", slog.String("addr", metricsAddr))
		if err := metricsServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			serverErr <- fmt.Errorf("metrics server: %w", err)
		}
	}()
	go func() {
		defer serverWG.Done()
		slog.Info("server listening", slog.String("addr", addr))
		if err := appServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			serverErr <- fmt.Errorf("app server: %w", err)
		}
	}()

	var serveErr error
	select {
	case serveErr = <-serverErr:
	case <-ctx.Done():
	}

	// Graceful shutdown: stop accepting connections, end the event streams,
	// then drain in-flight requests for up to shutdownTimeout.
	slog.Info("shutting down", slog.Duration("timeout", shutdownTimeout))
	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	appShutdownErr := shutdownHTTPServer(shutdownCtx, appServer)
	metricsShutdownErr := shutdownHTTPServer(shutdownCtx, metricsServer)
	serverWG.Wait()
	return errors.Join(serveErr, appShutdownErr, metricsShutdownErr)
}

// shutdownHTTPServer drains in-flight requests until ctx expires, then forces
// any remaining long-lived connections closed so the listener goroutine can
// always terminate.
func shutdownHTTPServer(ctx context.Context, srv *http.Server) error {
	shutdownErr := srv.Shutdown(ctx)
	if shutdownErr == nil {
		return nil
	}
	closeErr := srv.Close()
	if errors.Is(closeErr, http.ErrServerClosed) {
		closeErr = nil
	}
	return errors.Join(shutdownErr, closeErr)
}

func requiredEnv(name string) (string, error) {
	value := os.Getenv(name)
	if value == "" {
		return "", fmt.Errorf("%s is required", name)
	}
	return value, nil
}

func envOrDefault(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func boolEnv(name string, fallback bool) (bool, error) {
	raw := os.Getenv(name)
	if raw == "" {
		return fallback, nil
	}
	if raw != "true" && raw != "false" {
		return false, fmt.Errorf("%s must be true or false", name)
	}
	return raw == "true", nil
}

func validateOrigin(name, value string) error {
	if strings.HasSuffix(value, "/") {
		return fmt.Errorf("%s must not end with a trailing slash (got %q). Set it to something like https://example.com", name, value)
	}
	u, err := url.Parse(value)
	if err != nil || u.Scheme == "" || u.Host == "" || u.Hostname() == "" {
		return fmt.Errorf("%s must be an absolute URL with scheme http:// or https:// (got %q). Set it to something like https://example.com", name, value)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return fmt.Errorf("%s must use http:// or https:// (got scheme %q in %q)", name, u.Scheme, value)
	}
	if !validOriginPort(u.Port()) {
		return fmt.Errorf("%s has an invalid port in %q", name, value)
	}
	if u.Path != "" && u.Path != "/" {
		return fmt.Errorf("%s must not include a path (got %q). Set it to something like https://example.com", name, value)
	}
	if u.User != nil || u.RawQuery != "" || u.ForceQuery || strings.Contains(value, "#") {
		return fmt.Errorf("%s must be an origin without credentials, query parameters, or a fragment (got %q). Set it to something like https://example.com", name, value)
	}
	return nil
}

func validOriginPort(port string) bool {
	if port == "" {
		return true
	}
	_, err := strconv.ParseUint(port, 10, 16)
	return err == nil
}

func splitCSV(s string) []string {
	if s == "" {
		return nil
	}
	parts := strings.Split(s, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}

func newBlobStore(ctx context.Context) (blob.Store, error) {
	bucket := os.Getenv("BLOB_BUCKET")
	if bucket == "" {
		return nil, fmt.Errorf("BLOB_BUCKET is required")
	}
	region := os.Getenv("BLOB_REGION")
	if region == "" {
		region = os.Getenv("AWS_REGION")
	}
	if region == "" {
		region = "us-east-1"
	}
	return blob.NewS3(ctx, blob.S3Config{Bucket: bucket, Region: region, Endpoint: os.Getenv("BLOB_ENDPOINT"), AccessKeyID: os.Getenv("BLOB_ACCESS_KEY_ID"), SecretAccessKey: os.Getenv("BLOB_SECRET_ACCESS_KEY"), ForcePathStyle: os.Getenv("BLOB_FORCE_PATH_STYLE") == "true"})
}

// renderScriptsPerDocument reads BOCHORD_RENDER_SCRIPTS. "per-document",
// the default, renders a document without its scripts unless the operator
// allowed them for it. "allow" runs the scripts of every document.
func renderScriptsPerDocument(value string) (bool, error) {
	switch value {
	case "", "per-document":
		return true, nil
	case "allow":
		return false, nil
	}
	return false, fmt.Errorf("BOCHORD_RENDER_SCRIPTS (%q) must be per-document or allow", value)
}
