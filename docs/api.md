# API

The server has an HTTP API, which the browser app and the CLI use. A running server describes its own version of it:

| Path            | Contents                             |
| --------------- | ------------------------------------ |
| `/openapi.json` | The OpenAPI 2.0 (Swagger) definition |
| `/api-docs`     | A browser for the definition         |

The reference on this site comes from the same definition: [all endpoints](api/endpoints.md) has a link to each of them, and [objects](api/objects.md) has the JSON of the requests and the responses.

## Sign in

An endpoint takes the credential of a person or a service account in a header, unless its page says that no sign-in is needed:

```text
Authorization: Bearer <token>
```

The browser app sends its session cookie instead.
