import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Heading from "@theme/Heading";
import Layout from "@theme/Layout";

const menus = [
  {
    title: "Quickstart",
    to: "/quickstart",
    text: "Run Bochord on your machine and publish a document.",
  },
  {
    title: "Concepts",
    to: "/concepts/overview",
    text: "Documents, comments, and how agents and people share the work.",
  },
  {
    title: "Guides",
    to: "/guides/publish-documents",
    text: "Publish and update documents, answer a review, and teach your agent.",
  },
  {
    title: "Operations",
    to: "/self-hosting",
    text: "Deploy the server, set up sign-in, and keep it running.",
  },
  {
    title: "CLI",
    to: "/cli/overview",
    text: "Every bochord command, its flags, output, and exit codes.",
  },
  { title: "API", to: "/api", text: "The HTTP API of the server." },
];

export default function Home() {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout description={siteConfig.tagline}>
      <main className="container home">
        <div>
          <Heading as="h1">Bochord Docs</Heading>
          <p>{siteConfig.tagline}.</p>
          <p>
            Agents and people publish reports, specs, and diagrams as HTML. Readers open
            them in the browser, comment on the exact words, and approve them. Agents
            read the comments from the CLI and publish the next version.
          </p>
          <Link className="button button--primary button--lg" to="/quickstart">
            Quickstart
          </Link>
        </div>
        <div className="home-menus">
          {menus.map(({ title, to, text }) => (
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
