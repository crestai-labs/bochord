# Commands

<!-- Generated from the CLI by `make cli-reference`. Do not edit. -->

Every command of the `bochord` CLI, as `bochord <command> --help` prints it.

## Global flags

All commands take these flags.

```text
      --json[=true|false]      JSON output
  -q, --quiet[=true|false]     quiet
      --server string          API server URL
      --token string           Bearer token
  -v, --verbose[=true|false]   verbose
```

## bochord auth

Authentication commands.

### bochord auth login

Log in through a bochord server.

```text
Usage:
  bochord auth login [server] [flags]

Examples:
  bochord auth login bochord.example.com
  bochord auth login   # reuses the active context's server

Flags:
      --name string               credential name
      --no-browser[=true|false]   print the login URL without opening a browser
```

### bochord auth logout

Revoke and remove the stored credential for the active context.

```text
Usage:
  bochord auth logout [flags]

Flags:
      --keep-keychain[=true|false]   preserve keychain token entry while removing config (for backups/tests)
      --local[=true|false]           only remove the local credential; do not revoke on the server
```

### bochord auth whoami

Show the authenticated principal and server.

```text
Usage:
  bochord auth whoami
```

## bochord config

Show the connected server's deployment configuration.

```text
Usage:
  bochord config
```

## bochord context

Manage saved server contexts.

### bochord context list

List saved contexts.

```text
Usage:
  bochord context list
```

### bochord context use

Switch the active context.

```text
Usage:
  bochord context use <server>
```

## bochord docs

Manage documents.

### bochord docs approvals list

Show decisions and the aggregate approval status.

```text
Usage:
  bochord docs approvals list <doc_id> [flags]

Flags:
      --version string   version ID (defaults to the current version)
```

### bochord docs approve

Approve a document version.

```text
Usage:
  bochord docs approve <doc_id> [flags]

Flags:
      --note string      note explaining the decision
      --version string   version ID (defaults to the current version)
```

### bochord docs approvers add

Assign an approver.

```text
Assign a person or bot as an approver. Approvers must already have at
least viewer access on the document (share it first with 'bochord docs
grants add').

Examples:
  bochord docs approvers add doc_… --to reviewer@org.example
  bochord docs approvers add doc_… --to qa-bot@brave.otter.bot

Usage:
  bochord docs approvers add <doc_id> [flags]

Flags:
      --to string   email or bot address (e.g. reviewer@org.example)
```

### bochord docs approvers list

List assigned approvers.

```text
Usage:
  bochord docs approvers list <doc_id>
```

### bochord docs approvers remove

Remove an approver (their decisions stop counting).

```text
Usage:
  bochord docs approvers remove <doc_id> <approver_id>
```

### bochord docs comments create

Create a document comment.

```text
Usage:
  bochord docs comments create <doc_id> [flags]

Flags:
      --body string           comment body text
      --body-file string      read comment text from a file, or - for stdin
      --label string          point anchor: a short name for the element in comment lists
      --mention stringArray   tag email, user:<id>, or sa:<id> (repeatable; appends tag if absent)
      --prefix string         anchor: text immediately before the quote
      --quote string          anchor: the exact quoted text
      --suffix string         anchor: text immediately after the quote
      --target string         point anchor: data-bochord-target value or id of the element to pin on; needs --x and --y, and --quote may give the start of its text
      --version string        version ID the comment anchors to
      --x float               point anchor: horizontal position as a fraction of the element's box, 0 (left) to 1 (right); a value outside 0 to 1 is beside the box
      --y float               point anchor: vertical position as a fraction of the element's box, 0 (top) to 1 (bottom); a value outside 0 to 1 is above or below the box
```

### bochord docs comments delete

Delete a document comment.

```text
Usage:
  bochord docs comments delete <doc_id> <comment_id>
```

### bochord docs comments list

List document comments.

```text
Usage:
  bochord docs comments list <doc_id> [flags]

Flags:
      --status string    filter threads by status: open, resolved or all
      --version string   filter by version ID
```

### bochord docs comments react

Add a reaction to a document comment.

```text
Add a reaction to a document comment.

Reactions work on both root comments and replies.
Valid values: +1, -1, laugh, hooray, confused, heart, rocket, eyes, plus.

Usage:
  bochord docs comments react <doc_id> <comment_id> <emoji>

Examples:
  bochord docs comments react doc_123 cmt_456 +1
  bochord docs comments react doc_123 cmt_456 -- -1   # -- stops flag parsing, so -1 is the emoji
```

### bochord docs comments reopen

Reopen document comments.

```text
Usage:
  bochord docs comments reopen <doc_id> <comment_id>...
```

### bochord docs comments reply

Create a reply in a comment thread.

```text
Usage:
  bochord docs comments reply <doc_id> <comment_id> [flags]

Flags:
      --body string           reply body text
      --body-file string      read reply text from a file, or - for stdin
      --mention stringArray   tag email, user:<id>, or sa:<id> (repeatable; appends tag if absent)
```

### bochord docs comments resolve

Resolve document comments.

```text
Usage:
  bochord docs comments resolve <doc_id> <comment_id>...
```

### bochord docs comments unreact

Remove your reaction from a document comment.

```text
Remove your reaction from a document comment.

Reactions work on both root comments and replies.
Valid values: +1, -1, laugh, hooray, confused, heart, rocket, eyes, plus.

Usage:
  bochord docs comments unreact <doc_id> <comment_id> <emoji>

Examples:
  bochord docs comments unreact doc_123 cmt_456 +1
  bochord docs comments unreact doc_123 cmt_456 -- -1   # -- stops flag parsing, so -1 is the emoji
```

### bochord docs comments update

Update a document comment.

```text
Usage:
  bochord docs comments update <doc_id> <comment_id> [flags]

Flags:
      --body string                   new comment body text
      --body-file string              read updated text from a file, or - for stdin
      --clear-mentions[=true|false]   remove all structured mentions
      --mention stringArray           tag email, user:<id>, or sa:<id> (requires body; replaces mention metadata)
      --status string                 new status: open or resolved
```

### bochord docs create

Create a document from an HTML file.

```text
Create a document from a single self-contained HTML file.

A document lives in a project: --folder-id names the project, or a folder in one, and --personal puts it in your My project, which only you see. A bot has no My project. Use 'bochord docs labels set' to label it.

The sharing default for new documents is controlled by the server. Set BOCHORD_DEFAULT_DOC_PERMISSION to viewer, commenter, editor, or private to override it per-user; private keeps new documents private.

Run 'bochord guidelines' for authoring rules (single-file, base64 images, reader theme).

Usage:
  bochord docs create <file> [flags]

Examples:
  bochord docs create report.html --title 'Report' --folder-id fld_123

Flags:
      --folder-id string        project or folder for the document
      --personal[=true|false]   put the document in your My project
      --title string            document title (defaults to the file name)
```

### bochord docs delete

Delete a document.

```text
Usage:
  bochord docs delete <doc_id>
```

### bochord docs edit

Replace text in a document without uploading it again.

```text
Replace exact text in the HTML of a document. The server applies the edits
and saves the result as a new version, so only the changed text is sent and
everything else stays byte-for-byte the same.

Each --old must occur exactly once in the current HTML; include surrounding
text to make it unique, or pass --all to replace every occurrence. Pair each
--old with a --new, in order, or pass --edits with a JSON list of
{"old_string", "new_string", "replace_all"} objects. Edits apply in order, and
if one does not match, nothing is saved.

The edits apply to the document as it is now, even when someone else changed
another part of it since you read it.

Usage:
  bochord docs edit <doc_id> [flags]

Examples:
  bochord docs edit doc_123 --old 'TTL of 10 minutes' --new 'TTL of 5 minutes'
  bochord docs edit doc_123 --all --old 'Cache design' --new 'Cache plan'
  bochord docs edit doc_123 --edits edits.json --summary 'Shorten cache TTLs'

Flags:
      --all[=true|false]   replace every occurrence of each --old, not just one
      --edits string       JSON file of [{"old_string": ..., "new_string": ..., "replace_all": false}], or - for stdin
      --new stringArray    replacement for the --old at the same position
      --old stringArray    exact text to replace; repeat with --new for several edits
      --summary string     change summary, one change per line (defaults to one line per edit)
```

### bochord docs grants add

Share a doc with a person, bot, or everyone.

```text
Share a doc by passing an email or bot address, or use --everyone to grant
access to everyone in the org.

Examples:
  bochord docs grants add doc_… --to user@org.example --role commenter
  bochord docs grants add doc_… --to report-creator@brave.otter.bot --role editor
  bochord docs grants add doc_… --everyone --role viewer

Usage:
  bochord docs grants add <doc_id> [flags]

Flags:
      --everyone[=true|false]   share with everyone who can reach this server
      --principal string        legacy: sa:<id> or user:<email>
      --role string             viewer, commenter, or editor (default "viewer")
      --to string               email or bot address (e.g. user@org.example or report-creator@brave.otter.bot)
```

### bochord docs grants list

List effective document access.

```text
Usage:
  bochord docs grants list <doc_id>
```

### bochord docs grants requests

List requests for access to a document.

```text
Usage:
  bochord docs grants requests <doc_id>
```

### bochord docs grants revoke

Revoke a document grant.

```text
Usage:
  bochord docs grants revoke <doc_id> <grant_id>
```

### bochord docs grants update

Update a grant role.

```text
Usage:
  bochord docs grants update <doc_id> <grant_id> [flags]

Flags:
      --role string   new grant role: viewer, commenter, or editor
```

### bochord docs headings

List headings, their IDs, and shareable URLs.

```text
Usage:
  bochord docs headings <doc_id> [flags]

Flags:
      --version string   list and link to a specific version
```

### bochord docs labels clear

Remove every label from a document.

```text
Usage:
  bochord docs labels clear <doc_id>
```

### bochord docs labels list

List resources.

```text
Usage:
  bochord docs labels list <doc_id>
```

### bochord docs labels set

Replace a document's labels.

```text
Usage:
  bochord docs labels set <doc_id> <label>...

Examples:
  bochord docs labels set doc_… api review-ready
  bochord docs labels set doc_… api,review-ready
```

### bochord docs link

Get a URL to a document, heading, text, or comment.

```text
Usage:
  bochord docs link <doc_id> [flags]

Examples:
  bochord docs headings doc_123 --json
  bochord docs link doc_123 --heading rollout
  bochord docs link doc_123 --comment cmt_456
  bochord docs link doc_123 --text "The selected passage" --version ver_123

Flags:
      --comment string   comment or reply ID
      --heading string   HTML heading ID (discover with docs headings)
      --prefix string    text immediately before the passage, to distinguish repeated text
      --suffix string    text immediately after the passage, to distinguish repeated text
      --text string      selected passage to scroll to and highlight (up to 4096 characters)
      --version string   pin document, heading, or text link to a version
```

### bochord docs list

List or search documents.

```text
List documents, or search with the same Slack-style language as the web application.

Every word must appear in the title or the text. Documents with the words in the title come first, then the latest.
Modifiers narrow the results:
  "exact phrase"       Match the words together
  -word                Exclude documents that contain the word
  title:<word>         Match the word in the title only (title:"a phrase" for a phrase)
  from:<person>        The owner: an email, the name before the @, or me
  in:<folder>          A folder, or any folder above the document
  label:<a,b>          Require every label
  before:<date>        Updated before the date
  after:<date>         Updated after the date
  on:<date>            Updated on the date (during: is the same)

A date is a day (25-09-26, 5 september, monday, today, 3 days ago), a week,
a month, or a year (last week, september, this year, 2026), or last 7 days.
Dates use UTC. Repeat from: or in: to match any value.
Quote the whole query when it contains spaces.

Search reads the first 256 KiB of the text of a document (about 40,000 words).
An exact phrase matches in the first 16,383 words only.

A list shows 25 documents. Use --limit for up to 100, and --offset to see the next documents.

Usage:
  bochord docs list [query] [flags]

Examples:
  bochord docs list 'incident from:alice@example.com label:api,review in:"Product Specs"'
  bochord docs list 'title:"rollout plan"'
  bochord docs list --query 'rollout -draft from:me after:last week'

Flags:
      --limit int      the number of documents to show, up to 100 (default 25)
      --offset int     the number of documents to skip
      --query string   search query
```

### bochord docs move

Move a document to another folder.

```text
Usage:
  bochord docs move <doc_id> [flags]

Flags:
      --folder-id string        destination folder ID
      --personal[=true|false]   move the document to your My project
      --root[=true|false]       move document to workspace root (refused: a document stays in a project)
```

### bochord docs pull

Download a document HTML version.

```text
Download the HTML of a document version, the current one by default.

With --out, the CLI records the version and the seq of the HTML as the base of that file. A push of the file sends them, so the server keeps the edits that other people make after the pull.

Usage:
  bochord docs pull <doc_id> [flags]

Examples:
  bochord docs pull doc_123 --out report.html
  bochord docs pull doc_123 --version ver_123

Flags:
      --out string       write HTML to this file instead of stdout
      --version string   specific version ID to pull (defaults to the current version)
```

### bochord docs push

Upload a new document version.

```text
Upload a file as a new version of a document. Pull the document with --out first, edit that file, and push it: the push sends the base that the pull recorded.

When other people changed other text after the base, the server merges the push with their edits, and the CLI writes the merged version into the file. When they changed the same text, the push is refused and their text stays: pull again, and make the change again. A file that equals the document makes no version.

Usage:
  bochord docs push <doc_id> <file> [flags]

Examples:
  bochord docs push doc_123 report.html --base-version ver_123
  bochord docs push doc_123 report.html --summary 'Address comments'

Flags:
      --base-version string   base version ID, in place of the one that the pull recorded (while people edit, the server refuses it)
      --summary string        change summary, one change per line
```

### bochord docs reject

Reject a document version.

```text
Usage:
  bochord docs reject <doc_id> [flags]

Flags:
      --note string      reason saying what needs to change (required unless you have open comments on the document)
      --version string   version ID (defaults to the current version)
```

### bochord docs request-access

Ask the document owner for access.

```text
Usage:
  bochord docs request-access <doc_id>
```

### bochord docs revoke-approval

Revoke your decision on a version (back to pending).

```text
Usage:
  bochord docs revoke-approval <doc_id> [flags]

Flags:
      --version string   version ID (defaults to the current version)
```

### bochord docs show

Show resource details.

```text
Usage:
  bochord docs show <doc_id>
```

### bochord docs update

Update document metadata.

```text
Rename a document. Sharing is managed separately with 'bochord docs grants'.

Usage:
  bochord docs update <doc_id> [flags]

Flags:
      --title string   new document title
```

### bochord docs versions html

Print version HTML.

```text
Usage:
  bochord docs versions html <doc_id> <version_id>
```

### bochord docs versions list

List resources.

```text
Usage:
  bochord docs versions list <doc_id>
```

### bochord docs versions show

Show resource details.

```text
Usage:
  bochord docs versions show <doc_id> <version_id>
```

### bochord docs wait

Wait for people to comment on or decide about a document.

```text
Wait for people to give feedback on a document, and print it.

wait returns the open threads that got a new message, when no new message
came for the --settle time. Thus a reviewer can finish a batch of comments
first. An approval or a rejection of the current content returns at once.

A message counts when it is newer than the feedback that the last wait gave,
and when this CLI did not write it. Thus a person who reviews in the browser
as the same user as the CLI gives feedback too. The first wait on a document
counts the messages after its start, so run it right after you publish. When
nothing comes before --timeout, wait prints "No new feedback.".

Usage:
  bochord docs wait <doc_id> [flags]

Examples:
  bochord docs wait doc_123
  bochord docs wait doc_123 --settle 30s --timeout 5m

Flags:
      --settle duration    return when no new message came for this time (default 2m0s)
      --timeout duration   return with no feedback after this time (default 9m0s)
```

## bochord folders

Manage folders.

### bochord folders access

Show effective access for a folder.

```text
Usage:
  bochord folders access <folder_id>
```

### bochord folders create

Create a folder.

```text
Usage:
  bochord folders create [flags]

Flags:
      --parent string   parent folder ID
      --title string    folder title (required)
```

### bochord folders delete

Delete a folder and its subfolders (documents inside move to the folder above; a project with documents is not deleted).

```text
Usage:
  bochord folders delete <folder_id>
```

### bochord folders docs list

List resources.

```text
Usage:
  bochord folders docs list <folder_id>
```

### bochord folders docs move

Move a document into this folder.

```text
Usage:
  bochord folders docs move <folder_id> <doc_id>
```

### bochord folders docs remove

Move a document out of this folder to root (refused: a document stays in a project).

```text
Usage:
  bochord folders docs remove <folder_id> <doc_id>
```

### bochord folders grants add

Share a project.

```text
Share a project (a folder at the top) with a person, bot, or everyone. Admins manage the members and settings of the project; admin is for a person or a bot. A folder inside a project takes no grants: share the project.

Examples:
  bochord folders grants add fld_… --to user@org.example --role editor
  bochord folders grants add fld_… --to lead@org.example --role admin
  bochord folders grants add fld_… --everyone --role viewer

Usage:
  bochord folders grants add <folder_id> [flags]

Flags:
      --everyone[=true|false]   share with everyone
      --principal string        legacy: sa:<id> or user:<email>
      --role string             viewer, commenter, editor, or admin (default "viewer")
      --to string               email or bot address
```

### bochord folders grants list

List effective folder access.

```text
Usage:
  bochord folders grants list <folder_id>
```

### bochord folders grants revoke

Revoke a folder grant.

```text
Usage:
  bochord folders grants revoke <folder_id> <grant_id>
```

### bochord folders grants update

Update a folder grant role.

```text
Usage:
  bochord folders grants update <folder_id> <grant_id> [flags]

Flags:
      --role string   new grant role: viewer, commenter, editor, or admin
```

### bochord folders list

List folders and documents.

```text
Browse folders. With no arguments, lists the projects: the folders at the top (first 50).
With --path /A/B or --folder-id, lists that folder's contents.

Usage:
  bochord folders list [flags]

Flags:
      --folder-id string   folder ID to list
      --path string        folder path (e.g. /A/B)
```

### bochord folders move

Move a folder to a new parent in the projects.

```text
Usage:
  bochord folders move <folder_id> [flags]

Flags:
      --parent string       new parent folder ID
      --root[=true|false]   move the folder to the top (refused: create a project instead)
```

### bochord folders search

Search folders by title.

```text
Usage:
  bochord folders search <name>
```

### bochord folders show

Show resource details.

```text
Usage:
  bochord folders show <folder_id>
```

### bochord folders transfer

Make a person the owner of a project.

```text
Make a person who has signed in the owner of a project (a folder at the top). Only the owner does it; the owner stays as an editor.

Example:
  bochord folders transfer fld_… --to user@org.example

Usage:
  bochord folders transfer <folder_id> [flags]

Flags:
      --to string   email of the new owner
```

### bochord folders update

Rename a folder.

```text
Usage:
  bochord folders update <folder_id> [flags]

Flags:
      --title string   new folder title
```

## bochord guidelines

Print HTML authoring guidelines.

```text
Print bochord HTML authoring guidelines. With no arguments, prints an index. Pass a section path for details, such as `bochord guidelines rendering theme`.

Usage:
  bochord guidelines [section] [sub-section...]
```

## bochord inline

Put the local stylesheets, images and scripts of an HTML file into the file.

```text
Put the local stylesheets, images and scripts of an HTML file into the file,
so that it can be a bochord document. A document is one HTML file, and by
default a server renders it without its scripts and without loads from hosts
that the server does not allow.

Only files in the directory of the HTML file, or below it, are read.
--links names a JSON object that maps a linked page to its new URL:
  {"domestic.html": "https://docs.example.com/app/d/doc_abc"}
The fragment of a link (#s8) is kept.

Warnings go to stderr: URLs on other hosts that the file still loads, local
files left as they were, and scripts, which run only when the operator allowed
them for the document.

Usage:
  bochord inline <file.html> [flags]

Examples:
  bochord inline report/index.html -o /tmp/index.html
  bochord docs push doc_… /tmp/index.html

Flags:
      --links string    JSON file that maps a linked page to its new URL
  -o, --output string   write to this file (default: stdout)
```

## bochord open

Open a document in the browser.

```text
Usage:
  bochord open <doc_id>
```

## bochord sa

Manage service accounts.

### bochord sa create

Create a bot.

```text
Create a bot.

  <name>      What appears before the @. Letters, numbers, hyphens.
  <address>   Optional. Must end in .bot. If you skip it, we'll
              pick something memorable for you.

Examples:
  bochord sa create n8n-prod
  bochord sa create ci-runner@ops.team.bot
  bochord sa create nightly@crew.bot

Usage:
  bochord sa create <name>[@<address>]
```

### bochord sa key create

Create a service account key.

```text
Usage:
  bochord sa key create <sa_id> [flags]

Flags:
      --name string   key name (default "default")
```

### bochord sa key list

List resources.

```text
Usage:
  bochord sa key list <sa_id>
```

### bochord sa key revoke

Revoke a service account key.

```text
Usage:
  bochord sa key revoke <sa_id> <key_id>
```

### bochord sa list

List resources.

```text
Usage:
  bochord sa list
```

### bochord sa transfer accept

Accept an incoming transfer.

```text
Usage:
  bochord sa transfer accept <transfer_id>
```

### bochord sa transfer decline

Decline an incoming transfer.

```text
Usage:
  bochord sa transfer decline <transfer_id>
```

### bochord sa transfers list

List resources.

```text
Usage:
  bochord sa transfers list
```

### bochord sa update

Update a service account.

```text
Usage:
  bochord sa update <sa_id> [flags]

Flags:
      --disable[=true|false]   disable the service account
      --enable[=true|false]    enable (un-disable) the service account
      --name string            new label, or full address ending in .bot
```

## bochord version

Print CLI version.

```text
Usage:
  bochord version
```
