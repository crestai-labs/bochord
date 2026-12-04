import { Page, PageHeader, SettingsNav } from "@/components/layout/page";
import { beat } from "@/lib/enter";
import { useTitle } from "@/lib/use-title";
import { Bot, ExternalLink, KeyRound, Rocket } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/misc";
import { publicURL } from "@/lib/config";

export function DevelopersPage() {
  useTitle("Developers");
  const url = publicURL();
  return (
    <Page lane="focus">
      <SettingsNav />
      <PageHeader
        title="Developers"
        description="Use bochord from a terminal, or build directly against the API."
      />

      <div className="enter space-y-4" style={beat(2)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-4 w-4" /> Set up the CLI
            </CardTitle>
            <CardDescription>
              Prefer working from a terminal or letting a local agent run bochord
              commands? Install the CLI and bundled agent skill.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="mb-1.5 text-sm font-medium">Install</div>
              <CodeBlock>{`curl -fsSL ${url}/install.sh | sh`}</CodeBlock>
              <p className="mt-1.5 text-xs text-[var(--color-fg-muted)]">
                Works on macOS and Linux.
              </p>
            </div>
            <div>
              <div className="mb-1.5 text-sm font-medium">Sign in once</div>
              <CodeBlock>{`bochord auth login ${url}`}</CodeBlock>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" /> Authentication model
            </CardTitle>
            <CardDescription>
              Interactive sign-in for people, bearer tokens for unattended agents.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium">Interactive sign-in</div>
              <p className="mt-1 text-pretty text-xs text-[var(--color-fg-muted)]">
                OpenID Connect through this server's configured identity provider. The
                CLI uses it when you run{" "}
                <code className="font-mono">bochord auth login</code>.
              </p>
            </div>
            <div>
              <div className="text-sm font-medium">Bot token</div>
              <p className="mt-1 text-pretty text-xs text-[var(--color-fg-muted)]">
                Bearer token for headless agents that can't run OAuth — n8n, scheduled
                jobs, CI. Mint a key under{" "}
                <Link
                  className="font-medium text-[var(--color-fg)] underline-offset-2 hover:underline"
                  to="/app/settings/service-accounts"
                >
                  Bots
                </Link>{" "}
                and pass it as{" "}
                <code className="font-mono">Authorization: Bearer …</code>.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4" /> Bots
            </CardTitle>
            <CardDescription>
              Bots (service accounts in the API) are headless identities for agents that
              can’t run OAuth (n8n, CI, scheduled jobs). Mint bearer tokens here. Most
              users should ignore this — the CLI handles interactive sign-in
              automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/app/settings/service-accounts">Manage bots</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>API reference</CardTitle>
            <CardDescription>OpenAPI spec and Swagger UI.</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button asChild variant="outline">
              <a href="/api-docs" target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> Swagger UI
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href="/openapi.json" target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> openapi.json
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Example: raw HTTP</CardTitle>
            <CardDescription>
              List documents with the bearer token of a bot.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CodeBlock>{`curl -H "Authorization: Bearer <YOUR_KEY>" \\
  ${url}/v1/documents`}</CodeBlock>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
