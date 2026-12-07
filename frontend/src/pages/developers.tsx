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
import { useT } from "@/i18n";

export function DevelopersPage() {
  const t = useT();
  useTitle(t("settings.developers"));
  const url = publicURL();
  return (
    <Page lane="focus">
      <SettingsNav />
      <PageHeader
        title={t("settings.developers")}
        description={t("settings.developersDescription")}
      />

      <div className="enter space-y-4" style={beat(2)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-4 w-4" /> {t("settings.setUpCli")}
            </CardTitle>
            <CardDescription>{t("settings.setUpCliText")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="mb-1.5 text-sm font-medium">{t("settings.install")}</div>
              <CodeBlock>{`curl -fsSL ${url}/install.sh | sh`}</CodeBlock>
              <p className="mt-1.5 text-xs text-[var(--color-fg-muted)]">
                {t("settings.installPlatforms")}
              </p>
            </div>
            <div>
              <div className="mb-1.5 text-sm font-medium">
                {t("settings.signInOnce")}
              </div>
              <CodeBlock>{`bochord auth login ${url}`}</CodeBlock>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" /> {t("settings.authModel")}
            </CardTitle>
            <CardDescription>{t("settings.authModelText")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium">
                {t("settings.interactiveSignIn")}
              </div>
              <p className="mt-1 text-pretty text-xs text-[var(--color-fg-muted)]">
                {t.rich("settings.interactiveSignInText", {
                  command: <code className="font-mono">bochord auth login</code>,
                })}
              </p>
            </div>
            <div>
              <div className="text-sm font-medium">{t("settings.botToken")}</div>
              <p className="mt-1 text-pretty text-xs text-[var(--color-fg-muted)]">
                {t.rich("settings.botTokenText", {
                  bots: (
                    <Link
                      className="font-medium text-[var(--color-fg)] underline-offset-2 hover:underline"
                      to="/app/settings/service-accounts"
                    >
                      {t("settings.bots")}
                    </Link>
                  ),
                  header: <code className="font-mono">Authorization: Bearer …</code>,
                })}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4" /> {t("settings.bots")}
            </CardTitle>
            <CardDescription>{t("settings.botsCardText")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/app/settings/service-accounts">
                {t("settings.manageBots")}
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("settings.apiReference")}</CardTitle>
            <CardDescription>{t("settings.apiReferenceText")}</CardDescription>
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
            <CardTitle>{t("settings.rawHttpExample")}</CardTitle>
            <CardDescription>{t("settings.rawHttpExampleText")}</CardDescription>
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
