import { useAccessRequests } from "@/lib/hooks";
import { useT } from "@/i18n";

// AccessRequestMark is a dot on a document that people asked to see. The
// requests are in the header inbox and in the share sheet.
export function AccessRequestMark({ documentId }: { documentId: string }) {
  const t = useT();
  const count =
    useAccessRequests().data?.items.filter((r) => r.document_id === documentId)
      .length ?? 0;
  if (!count) return null;
  return (
    <span
      role="img"
      aria-label={t("browse.accessRequests", { count })}
      className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent)]"
    />
  );
}
