import { Page } from "@/components/layout/page";
import { ErrorState } from "@/components/error-state";
import { useTitle } from "@/lib/use-title";
import { useT } from "@/i18n";

export function NotFoundPage() {
  const t = useT();
  useTitle(t("common.pageNotFound"));
  return (
    <Page lane="focus">
      <ErrorState
        title={t("common.pageNotFound")}
        description={t("common.pageNotFoundText")}
      />
    </Page>
  );
}
