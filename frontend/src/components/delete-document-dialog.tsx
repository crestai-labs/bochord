import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useT } from "@/i18n";

// Delete-document confirmation shared by the documents table row and the
// document toolbar dropdown. Pass `trigger` to let a button open it, or
// `open`/`onOpenChange` to control it from outside. A dialog launched from a
// dropdown menu must use the controlled form and be rendered outside the
// menu: menus close when the window loses focus and unmount their contents.
export function DeleteDocumentDialog({
  title,
  trigger,
  open,
  onOpenChange,
  onConfirm,
  description,
}: {
  title: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onConfirm: () => void;
  description?: string;
}) {
  const t = useT();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent>
        <AlertDialogTitle>{t("common.deleteTitle", { title })}</AlertDialogTitle>
        <AlertDialogDescription>
          {description ?? t("common.deleteDocumentText")}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="danger" onClick={onConfirm}>
            {t("common.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
