import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, APIError } from "@/api";
import { errorMessage } from "@/lib/errors";
import { useMounted } from "@/lib/hooks";
import { queryKeys } from "@/lib/queryKeys";
import { currentLanguage, t } from "@/i18n";

export type ResourceType = "document" | "folder";

// The key of the words that the delete of a folder shows.
export const FOLDER_DELETE_DESCRIPTION = "browse.folderDeleteDescription";

// Favorite state + toggle mutation shared by every card/row action cluster.
// When `favorite` is provided by the parent (already-fetched favorites) it
// wins; otherwise we fall back to the favorites query.
export function useToggleFavorite(
  resourceType: ResourceType,
  resourceId: string,
  favorite?: boolean,
) {
  const qc = useQueryClient();
  const favorites = useQuery({
    queryKey: queryKeys.favorites(),
    queryFn: api.listFavorites,
  });
  const isFavorite =
    favorite ??
    (favorites.data?.items || []).some(
      (p) => p.resource_type === resourceType && p.resource_id === resourceId,
    );
  // The mutation sends the state that the reader asked for, and stays busy
  // until the favorites load again, so that the mark never shows the old state
  // as the result and a second press waits.
  const toggleFavorite = useMutation({
    mutationFn: (add: boolean) =>
      add
        ? api.putFavorite(resourceType, resourceId)
        : api.deleteFavorite(resourceType, resourceId),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.favorites() }),
    onError: (e, add) =>
      toast.error(
        errorMessage(
          e,
          add ? t("browse.favoriteAddFailed") : t("browse.favoriteRemoveFailed"),
        ),
      ),
  });
  // When the favorites failed to load, the state is unknown, so that a failed
  // list never reads as "not a favorite". It is not known yet either while
  // they load and the parent gave no state.
  return {
    unknown: favorites.isError && !favorites.data,
    loading: favorite === undefined && favorites.isPending,
    isFavorite,
    toggleFavorite,
  };
}

// Delete mutation shared by every card/row action cluster. The toast names
// the item, as its card is gone when the toast shows.
export function useDeleteResource(
  resourceType: ResourceType,
  resourceId: string,
  title: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      resourceType === "folder"
        ? api.deleteFolder(resourceId)
        : api.deleteDocument(resourceId),
    onSuccess: () => {
      toast.success(t("browse.deleted", { title }));
      qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
      qc.invalidateQueries({ queryKey: queryKeys.documents() });
      qc.invalidateQueries({ queryKey: queryKeys.favorites() });
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.deleteFailed"))),
  });
}

// A move of a document or folder into the folder `to`, from the folder `from`
// that it is in. A document lives in a project, so nothing moves to the top.
// The toast names the folder `toTitle`.
export type Move = {
  type: ResourceType;
  id: string;
  from?: string;
  to: string;
  toTitle?: string;
  // The reader confirmed who will see it, so the warning of the server says
  // nothing new.
  confirmed?: boolean;
};

// Move mutation shared by drag and drop and the Move dialog. A move that
// changes who has access gives a warning to show instead of the toast, in a
// dialog while the page that moved it is on screen, or else in a toast.
export function useMoveResource() {
  const qc = useQueryClient();
  const mounted = useMounted();
  const [warning, setWarning] = useState<string | null>(null);
  const move = useMutation({
    // The result is the warning, if the server gives one. English shows its
    // words, and another language its own.
    mutationFn: async ({ type, id, to }: Move) => {
      const warning =
        type === "folder"
          ? (await api.updateFolder(id, undefined, to)).permission_warning?.message
          : (await api.moveDocumentToFolder(to, id)).permission_warning?.message;
      if (!warning || currentLanguage() === "en") return warning;
      return type === "folder"
        ? t("browse.moveWarningFolder")
        : t("browse.moveWarningDocument");
    },
    onSuccess: (warning, { type, id, from, to, toTitle, confirmed }) => {
      if (confirmed) warning = undefined;
      qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
      qc.invalidateQueries({ queryKey: queryKeys.documents() });
      qc.invalidateQueries({ queryKey: queryKeys.favorites() });
      qc.invalidateQueries({
        queryKey: type === "folder" ? queryKeys.folder(id) : queryKeys.document(id),
      });
      if (warning && mounted.current) setWarning(warning);
      else if (warning)
        toast.warning(warning, { duration: Infinity, closeButton: true });
      else
        toast.success(
          toTitle ? t("browse.movedTo", { title: toTitle }) : t("browse.moved"),
          {
            action: from
              ? {
                  label: t("browse.undo"),
                  onClick: () => move.mutate({ type, id, from: to, to: from }),
                }
              : undefined,
          },
        );
    },
    onError: (e) =>
      toast.error(
        e instanceof APIError && e.status === 403
          ? t("browse.cannotMoveThere")
          : errorMessage(e, t("browse.moveFailed")),
      ),
  });
  return { move, warning, clearWarning: () => setWarning(null) };
}
