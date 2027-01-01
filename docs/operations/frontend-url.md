# How the frontend gets its public URL

When the server returns `index.html`, it substitutes the `BOCHORD_APP_ORIGIN`
value into a placeholder so the React app can read it synchronously at
boot. This drives copy-paste-correct commands in the UI:

- The install and sign-in commands and the `curl` example on the
  **Developers** page.
- The bearer-token CLI snippet in the **Service accounts** detail
  panel.

No extra API call is made; the value comes from the same env you already
configured for the server.
