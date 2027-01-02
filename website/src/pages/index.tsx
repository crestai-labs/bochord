import Link from "@docusaurus/Link";
import Translate, { translate } from "@docusaurus/Translate";
import Heading from "@theme/Heading";
import Layout from "@theme/Layout";

// A function, because a page knows its language only while it renders.
const menus = () => [
  {
    title: "Quickstart",
    to: "/quickstart",
    text: translate({
      id: "home.quickstart",
      message: "Run Bochord on your machine and publish a document.",
    }),
  },
  {
    title: "Concepts",
    to: "/concepts/overview",
    text: translate({
      id: "home.concepts",
      message: "Documents, comments, and how agents and people share the work.",
    }),
  },
  {
    title: "Guides",
    to: "/guides/publish-documents",
    text: translate({
      id: "home.guides",
      message: "Publish and update documents, answer a review, and teach your agent.",
    }),
  },
  {
    title: "Operations",
    to: "/self-hosting",
    text: translate({
      id: "home.operations",
      message: "Deploy the server, set up sign-in, and keep it running.",
    }),
  },
  {
    title: "CLI",
    to: "/cli/overview",
    text: translate({
      id: "home.cli",
      message: "Every bochord command, its flags, output, and exit codes.",
    }),
  },
  {
    title: "API",
    to: "/api",
    text: translate({ id: "home.api", message: "The HTTP API of the server." }),
  },
];

export default function Home() {
  const tagline = translate({
    id: "home.tagline",
    message: "A safe home for the HTML documents that agents and people write.",
  });
  return (
    <Layout description={tagline}>
      <main className="container home">
        <div>
          <Heading as="h1">
            <Translate id="home.title">Bochord Docs</Translate>
          </Heading>
          <p>{tagline}</p>
          <p>
            <Translate id="home.lead">
              Agents and people publish reports, specs, and diagrams as HTML. Readers
              open them in the browser, comment on the exact words, and approve them.
              Agents read the comments from the CLI and publish the next version.
            </Translate>
          </p>
          <Link className="button button--primary button--lg" to="/quickstart">
            Quickstart
          </Link>
        </div>
        <div className="home-menus">
          {menus().map(({ title, to, text }) => (
            <Link key={title} className="home-menu" to={to}>
              <Heading as="h2">{title}</Heading>
              <p>{text}</p>
            </Link>
          ))}
        </div>
      </main>
    </Layout>
  );
}
