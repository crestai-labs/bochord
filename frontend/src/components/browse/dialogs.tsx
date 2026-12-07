import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DraftNotice } from "@/components/draft-notice";
import { api } from "@/api";
import { useEditDraft } from "@/lib/edit-drafts";
import { errorMessage } from "@/lib/errors";
import { queryKeys } from "@/lib/queryKeys";
import { useT } from "@/i18n";

// Creates a project (a folder at the top), or a subfolder when
// `parentFolderId` is given. The one who makes a project owns it.
export function NewFolderDialog({
  open,
  onOpenChange,
  parentFolderId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentFolderId?: string;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {parentFolderId ? t("browse.newSubfolder") : t("browse.newProject")}
          </DialogTitle>
        </DialogHeader>
        <NewFolderForm
          parentFolderId={parentFolderId}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

// The form mounts each time the dialog opens. The name is a draft of the
// parent (`folder-name:<parentId>`): Esc, a click outside and a reload keep
// it, and Cancel discards it. A folder made after Cancel still shows in a
// toast, and does not close or clear a later form.
function NewFolderForm({
  parentFolderId,
  onClose,
}: {
  parentFolderId?: string;
  onClose: () => void;
}) {
  const t = useT();
  const name = useEditDraft(`folder-name:${parentFolderId ?? ""}`, "");
  const label = parentFolderId ? t("browse.folderName") : t("browse.projectName");
  const title = name.value;
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: (sent: string) => api.createFolder(sent, parentFolderId),
    onSuccess: (_, sent) => {
      name.sent(sent);
      toast.success(
        parentFolderId
          ? t("browse.createdFolder", { name: sent })
          : t("browse.createdProject", { name: sent }),
      );
      qc.invalidateQueries({
        queryKey: parentFolderId
          ? queryKeys.folders(parentFolderId)
          : queryKeys.foldersAll(),
      });
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.createFailed"))),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && !create.isPending)
          create.mutate(title, { onSuccess: onClose });
      }}
    >
      <Input
        placeholder={label}
        aria-label={label}
        value={title}
        onChange={(e) => name.setValue(e.target.value)}
        autoFocus
      />
      <DraftNotice
        draft={name}
        cameBack={
          parentFolderId ? t("browse.folderNameBack") : t("browse.projectNameBack")
        }
      />
      <DialogFooter className="mt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            name.discard();
            onClose();
          }}
        >
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!title.trim()} busy={create.isPending}>
          {t("browse.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

// Renames a folder. The name is a draft of the folder (`folder-title:<id>`)
// that starts from its title. Esc, a click outside and a reload keep it, and
// Cancel discards it. If someone renames the folder while the form is open,
// the form keeps the reader's name and asks which one to use.
export function RenameFolderDialog({
  open,
  onOpenChange,
  ...folder
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  title: string;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("browse.renameFolder")}</DialogTitle>
        </DialogHeader>
        <RenameFolderForm {...folder} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RenameFolderForm({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  const t = useT();
  const name = useEditDraft(`folder-title:${id}`, title, title);
  const qc = useQueryClient();
  const rename = useMutation({
    mutationFn: (sent: string) => api.updateFolder(id, sent),
    onSuccess: (_, sent) => {
      name.sent(sent);
      qc.invalidateQueries({ queryKey: queryKeys.folder(id) });
      toast.success(t("browse.renamedTo", { name: sent }));
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.renameFailed"))),
  });
  const next = name.value.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (next && !name.stale && !rename.isPending)
          rename.mutate(next, { onSuccess: onClose });
      }}
    >
      <Input
        aria-label={t("browse.folderName")}
        value={name.value}
        onChange={(e) => name.setValue(e.target.value)}
        autoFocus
      />
      <DraftNotice
        draft={name}
        cameBack={t("browse.folderNameBack")}
        stale={{
          say: t("browse.folderRenamedElsewhere"),
          quote: title,
          take: t("browse.useNewName"),
          keep: t("common.keepMine"),
        }}
      />
      <DialogFooter className="mt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            name.discard();
            onClose();
          }}
        >
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!next || name.stale} busy={rename.isPending}>
          {t("browse.rename")}
        </Button>
      </DialogFooter>
    </form>
  );
}

// "Access may change" warning shown after a move whose permissions differ.
export function AccessWarningDialog({
  warning,
  onClose,
}: {
  warning: string | null;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open={!!warning} onOpenChange={() => onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("browse.accessMayChange")}</DialogTitle>
          <DialogDescription>{warning}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => onClose()}>{t("browse.gotIt")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
