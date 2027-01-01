import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

// One sidebar per menu of the navbar.
const sidebars: SidebarsConfig = {
  quickstart: ["quickstart"],
  concepts: [
    "concepts/overview",
    "concepts/documents",
    "concepts/comments",
    "concepts/agents-and-people",
    "roadmap",
  ],
  guides: ["guides/publish-documents", "guides/review-with-comments", "guides/skills"],
  operations: [
    "self-hosting",
    {
      type: "category",
      label: "Set up",
      items: [
        "operations/requirements",
        "operations/sign-in",
        "operations/environment-variables",
      ],
    },
    {
      type: "category",
      label: "Deploy",
      items: [
        "operations/docker-compose",
        "operations/docker",
        "operations/systemd",
        "operations/production-checklist",
        "operations/cli-installation",
      ],
    },
    {
      type: "category",
      label: "Operate",
      items: [
        "operations/administrators",
        "operations/users",
        "operations/upgrading",
        "operations/approval-events",
        "operations/endpoints",
      ],
    },
    {
      type: "category",
      label: "How it works",
      items: [
        "operations/frontend-url",
        "operations/link-previews",
        "operations/storage",
      ],
    },
    "releasing",
  ],
  cli: ["cli/overview", "cli/commands"],
  api: ["api"],
};

export default sidebars;
