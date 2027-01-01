# Health and metadata endpoints

```text
GET /openapi.json              OpenAPI 2.0 (Swagger 2.0) spec
GET /api-docs                  Swagger UI
GET /commit.txt                Build revision (controlled by BOCHORD_COMMIT_SHA) (Can be used for canary deployments)
GET /livez                     Liveness JSON: {"status":"ok"}
GET /readyz                    Readiness JSON with dependency checks
GET /.well-known/bochord.json   Deployment discovery
```
