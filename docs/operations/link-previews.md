# Document titles and link previews

For a document page (`/app/d/:id`), the server also puts the document's title,
a short description and Open Graph tags into `index.html`, so that browser
tabs, bookmarks and link previews show the document before the app loads. The
description is the start of the document's text, or the owner and the date of
the last version when the text is not indexed yet. Sensitive values such as
one-time codes are redacted from the description.

Only a caller who may read the document gets them. Everyone else, including a
chat app that fetches the link to preview it, gets the generic page: the app
that fetches the link is not signed in. `og:url` needs
`BOCHORD_APP_ORIGIN`.

Document pages are sent with `Cache-Control: private, no-cache`, because their
content depends on who asks. If the lookups take longer than a second, the
server sends the generic page.
