import { existsSync } from "node:fs";
import path from "node:path";
import type * as Preset from "@docusaurus/preset-classic";
import type { Config } from "@docusaurus/types";
import { themes } from "prism-react-renderer";
import include, { includedHash } from "./plugins/include.ts";
import repositoryLinks from "./plugins/repository-links.ts";

const repository = "https://github.com/crestai-labs/bochord";

// The file of a page in the repository: its translation where there is one, else its original.
const sourceOf = (locale: string, docPath: string) => {
  const translation = `website/i18n/${locale}/docusaurus-plugin-content-docs/current/${docPath}`;
  return existsSync(path.join(__dirname, "..", translation))
    ? translation
    : `docs/${docPath}`;
};

const config: Config = {
  title: "Bochord",
  tagline: "A safe home for the HTML documents that agents and people write",
  url: "https://crestai-labs.github.io",
  baseUrl: "/bochord/",
  organizationName: "crestai-labs",
  projectName: "bochord",
  favicon: "logo.png",
  staticDirectories: ["../docs/assets"],
  trailingSlash: false,

  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",
  onDuplicateRoutes: "throw",

  // The pages of a locale are in `i18n/<locale>/` (README.md).
  i18n: {
    defaultLocale: "en",
    locales: ["en", "ja"],
    localeConfigs: {
      en: { label: "English" },
      ja: { label: "日本語" },
    },
  },

  // `.md` is read as the CommonMark that GitHub renders, `.mdx` as MDX.
  markdown: {
    format: "detect",
    mermaid: true,
    preprocessor: include,
    hooks: {
      onBrokenMarkdownLinks: "throw",
      onBrokenMarkdownImages: "throw",
    },
  },
  themes: ["@docusaurus/theme-mermaid"],
  plugins: [
    // webpack resolves this optional package of the theme even while it is unused.
    () => ({
      name: "mermaid-without-elk",
      configureWebpack: () => ({
        resolve: { alias: { "@mermaid-js/layout-elk": false } },
      }),
    }),
    // The cache of webpack does not see the files that a page includes.
    () => ({
      name: "included-files-cache",
      configureWebpack: ({ cache }) =>
        typeof cache === "object" && cache.type === "filesystem"
          ? { cache: { ...cache, version: `${cache.version}-${includedHash()}` } }
          : {},
    }),
  ],

  presets: [
    [
      "classic",
      {
        docs: {
          path: "../docs",
          routeBasePath: "/",
          exclude: ["proposals/**"],
          sidebarPath: "./sidebars.ts",
          editUrl: ({ locale, docPath }) =>
            `${repository}/edit/main/${sourceOf(locale ?? "en", docPath)}`,
          beforeDefaultRemarkPlugins: [[repositoryLinks, { repository }]],
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: "Bochord",
      logo: { alt: "", src: "logo.png" },
      items: [
        { type: "docSidebar", sidebarId: "quickstart", label: "Quickstart" },
        { type: "docSidebar", sidebarId: "concepts", label: "Concepts" },
        { type: "docSidebar", sidebarId: "guides", label: "Guides" },
        { type: "docSidebar", sidebarId: "operations", label: "Operations" },
        { type: "docSidebar", sidebarId: "cli", label: "CLI" },
        { type: "docSidebar", sidebarId: "api", label: "API" },
        { type: "localeDropdown", position: "right" },
        { href: repository, label: "GitHub", position: "right" },
      ],
    },
    docs: { sidebar: { hideable: true } },
    footer: {
      links: [
        { label: "GitHub", href: repository },
        { label: "Roadmap", to: "/roadmap" },
        { label: "License", href: `${repository}/blob/main/LICENSE` },
      ],
    },
    prism: {
      theme: themes.github,
      darkTheme: themes.dracula,
      additionalLanguages: ["bash", "json"],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
