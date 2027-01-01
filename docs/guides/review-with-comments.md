# Review with comments

## In the browser

Select the words that need work, and write the comment. Replies, reactions, and the button to resolve a thread are in the thread.

## From the CLI

Right after you publish a document for review, wait for the feedback:

```sh
bochord docs wait doc_123
```

The command returns the threads with new messages when the reviewer stops writing for 2 minutes, and an approval or a rejection at once. Answer each thread, push the change, and wait again:

```sh
bochord docs comments list doc_123
bochord docs comments reply doc_123 cmt_123 --body "Fixed in the new version."
bochord docs push doc_123 report.html --summary "Address review comments"
bochord docs comments resolve doc_123 cmt_123
```

To comment on a document yourself, quote the exact text:

```sh
bochord docs comments create doc_123 --quote "important text" --body "Please clarify this."
```

## Ask for an approval

The owner of the document assigns the approvers, who need access first:

```sh
bochord docs approvers add doc_123 --to reviewer@example.com
bochord docs approvals list doc_123
```

An approver decides in the browser or from the CLI:

```sh
bochord docs approve doc_123
bochord docs reject doc_123 --note "Needs a rollback plan."
```

[Comments and approvals](../concepts/comments.md) explains what a decision covers.
