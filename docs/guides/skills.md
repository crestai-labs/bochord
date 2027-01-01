# Teach an agent with the skill

[`skills/bochord`](../../skills/bochord/SKILL.md) is a skill that teaches an agent when and how to use the CLI: read the guidelines first, publish a report, update a document in place of creating a copy, and answer a review.

## Install it

Copy the directory from a checkout of the repository into the skills directory of your agent. For Claude Code:

```sh
mkdir -p ~/.claude/skills
cp -R skills/bochord ~/.claude/skills/
```

The agent needs the `bochord` CLI on its `PATH`, [signed in](../cli/overview.md#auth) to your server.

## Use it

Ask for a document, or give the agent the URL of one:

> Write up the incident as a report and publish it on bochord.

> Address the comments on `https://bochord.example.com/app/d/doc_123`.

An agent without skills can work from the CLI alone: tell it to run `bochord guidelines` before it writes a document.
