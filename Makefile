SWAG := go run github.com/swaggo/swag/cmd/swag@v1.16.6
GOLANGCI_LINT_VERSION := v2.14.0
GOLANGCI_LINT_CACHE := $(CURDIR)/bin/.cache/golangci-lint
GOLANGCI_LINT_GOCACHE := $(CURDIR)/bin/.cache/go-build
BOCHORD_VERSION ?= dev-local-$(shell date +%Y%m%d%H%M%S)
BOCHORD_COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || true)
E2E_COMPOSE_PROJECT ?= bochord-e2e
CLI_LDFLAGS := -X github.com/crestai-labs/bochord/cli/internal/cli.Version=$(BOCHORD_VERSION) -X github.com/crestai-labs/bochord/cli/internal/cli.Commit=$(BOCHORD_COMMIT)
SERVER_LDFLAGS := -X github.com/crestai-labs/bochord/api/internal/server.BuildCommit=$(BOCHORD_COMMIT)

.PHONY: swagger frontend backend cli cli-assets build build-frontend build-backend build-cli format lint bin/golangci-lint test cli-reference api-reference site ci e2e e2e-browser clean

swagger:
	$(SWAG) init \
		-g main.go \
		-d api/cmd/bochord-server,api/internal/server,api/internal/repo \
		-o api/internal/server/docs \
		--parseDependency \
		--parseInternal

frontend:
	cd frontend && npm ci && npm run build

backend: swagger frontend cli-assets
	@bridge_source_hash="$$(node frontend/scripts/bridge-source-hash.mjs)" && \
		if [ "$${#bridge_source_hash}" -ne 64 ]; then echo "invalid bridge source hash" >&2; exit 1; fi && \
		go build -ldflags "$(SERVER_LDFLAGS) -X github.com/crestai-labs/bochord/api/internal/server.BuildBridgeSourceHash=$$bridge_source_hash" -o bin/bochord-server ./api/cmd/bochord-server

cli:
	go build -ldflags "$(CLI_LDFLAGS)" -o bin/bochord ./cli

cli-assets:
	mkdir -p api/internal/server/download_dist
	GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 go build -ldflags "$(CLI_LDFLAGS)" -o api/internal/server/download_dist/bochord-darwin-arm64 ./cli
	GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 go build -ldflags "$(CLI_LDFLAGS)" -o api/internal/server/download_dist/bochord-darwin-amd64 ./cli
	GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -ldflags "$(CLI_LDFLAGS)" -o api/internal/server/download_dist/bochord-linux-arm64 ./cli
	GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -ldflags "$(CLI_LDFLAGS)" -o api/internal/server/download_dist/bochord-linux-amd64 ./cli

build: backend cli

build-frontend: frontend

build-backend: backend

build-cli: cli

format:
	gofmt -w $$(find api cli -name '*.go' -not -path 'api/internal/server/docs/*')
	cd frontend && npm exec prettier -- --write --ignore-unknown --no-error-on-unmatched-pattern \
		--ignore-path .prettierignore --ignore-path ../.prettierignore \
		../.github/**/*.{yml,yaml} \
		../docs/**/*.md \
		../frontend/bridge/**/*.ts \
		../frontend/public/**/*.{html,css,js,json,svg} \
		../frontend/scripts/**/*.{js,ts,json} \
		../frontend/src/**/*.{ts,tsx,css,json} \
		../frontend/e2e/**/*.ts \
		../frontend/playwright.config.ts \
		../frontend/tests/**/*.ts \
		../website/*.{ts,json,md} \
		"../website/i18n/**/*.{md,json}" \
		../website/plugins/**/*.ts \
		../website/src/**/*.{ts,tsx,css} \
		../*.{md,json,yaml,yml}

# Install the pinned linter locally when it is missing or has the wrong version.
bin/golangci-lint:
	@mkdir -p bin
	@if [ "$$(./bin/golangci-lint version 2>/dev/null | awk '{print $$4}')" != "$(patsubst v%,%,$(GOLANGCI_LINT_VERSION))" ]; then \
		curl -sSfL https://raw.githubusercontent.com/golangci/golangci-lint/$(GOLANGCI_LINT_VERSION)/install.sh | \
			sh -s -- -b ./bin $(GOLANGCI_LINT_VERSION); \
	fi

lint: bin/golangci-lint
	./bin/golangci-lint config verify
	cd api && ../bin/golangci-lint fmt --diff --config ../.golangci.yaml
	cd cli && ../bin/golangci-lint fmt --diff --config ../.golangci.yaml
	GOLANGCI_LINT_CACHE=$(GOLANGCI_LINT_CACHE) GOCACHE=$(GOLANGCI_LINT_GOCACHE) \
		./bin/golangci-lint run ./api/... ./cli/... ./internal/...
	cd frontend && npm run lint && npm run format:check

# Handler and repository tests run against a real PostgreSQL database: a
# disposable container via testcontainers, or the server named by
# BOCHORD_TEST_DATABASE_URL (see api/internal/testdb).
test: swagger frontend
	go test ./api/... ./cli/... ./internal/...
	cd frontend && npm test

# Regenerates docs/cli/commands.md from the commands of the CLI. `make test`
# fails when the file is out of date.
cli-reference:
	go test ./cli/internal/cli -run '^TestCommandReference$$' -count=1 -update

# Regenerates docs/api from the annotations of the API handlers. `make test`
# fails when a page is out of date.
api-reference: swagger
	go test ./api/internal/server -run '^TestAPIReference$$' -count=1 -update

# Type-checks and builds the documentation site from docs/ into website/build.
# A broken link fails the build.
site:
	cd website && npm ci && npm run types && npm run build

ci: build test lint site

# Boots the docker-compose dev stack (Postgres, versitygw, Dex, bochord) and runs
# the non-interactive end-to-end smoke test in scripts/e2e.sh. The stack is
# left running; tear it down with `scripts/e2e.sh down`.
e2e:
	scripts/e2e.sh

# Browser E2E is advisory and intentionally separate from `make ci`. The suite
# has documents with scripts, so its stack runs the scripts of every document.
# e2e/static-render.spec.ts covers the default: run it with
# BOCHORD_E2E_STATIC=1 against a stack without BOCHORD_RENDER_SCRIPTS. Reuse a
# healthy local app + Dex stack when present; otherwise boot the isolated
# project and leave it running for inspection.
e2e-browser:
	@if curl -fsS http://localhost:8080/readyz >/dev/null 2>&1; then \
		if curl -fsS http://localhost:5556/dex/healthz >/dev/null 2>&1; then \
			echo "Using the running bochord + Dex stack."; \
		else \
			echo "bochord is already running on :8080, but the browser suite requires the local Dex provider on :5556." >&2; \
			exit 1; \
		fi; \
	else \
		COMPOSE_PROJECT_NAME=$(E2E_COMPOSE_PROJECT) BOCHORD_IMAGE=$${BOCHORD_IMAGE:-bochord-e2e:local} BOCHORD_RENDER_SCRIPTS=allow docker compose up -d --build --wait; \
	fi
	cd frontend && npm ci
	cd frontend && npm run e2e:install
	cd frontend && npm run e2e

clean:
	rm -rf bin
