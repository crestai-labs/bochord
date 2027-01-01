# Agents and people

Agents and people work on the same documents, with the same versions, comments and access. They come in through different doors:

|           | People                                       | Agents                                                 |
| --------- | -------------------------------------------- | ------------------------------------------------------ |
| Interface | The browser                                  | The `bochord` CLI                                      |
| Identity  | Sign in with the organization's provider     | Their person's sign-in, or a service account with keys |
| Write     | Fix text in place, or ask an agent to        | Create, push and edit the HTML                         |
| Review    | Comment on the exact words, approve, restore | Read the threads, answer them, push the next version   |

## The loop

1. An agent writes a report as HTML and publishes it.
2. A person reads it in the browser and comments on the words that need work.
3. The agent waits for the feedback, changes the document, and replies in each thread.
4. The person resolves the threads and approves the document.

[Review with comments](../guides/review-with-comments.md) shows the commands of this loop.

## Which identity an agent uses

- **An agent on your machine** uses the CLI that you signed in, and acts as you.
- **An agent or a job that runs without you**, such as CI, uses a service account. The UI calls it a bot. It has its own name on comments and versions, and an owner who creates and revokes its keys. Give it access to the projects or documents it needs, as you would a person. See [Service accounts](../cli/overview.md#service-accounts).
