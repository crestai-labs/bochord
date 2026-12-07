import {
  ArrowDownAZ,
  Clock,
  LayoutGrid,
  List,
  ListTree,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import {
  folderSortStore,
  folderViewModeStore,
  viewModeStore,
  type FolderViewMode,
  type SortOrder,
  type ViewMode,
} from "@/lib/view-mode";
import { useT } from "@/i18n";

type ViewLabel =
  | "browse.galleryView"
  | "browse.listView"
  | "browse.treeView"
  | "browse.sortRecent"
  | "browse.sortName";

const VIEW_MODES: { value: ViewMode; label: ViewLabel; icon: LucideIcon }[] = [
  { value: "gallery", label: "browse.galleryView", icon: LayoutGrid },
  { value: "list", label: "browse.listView", icon: List },
];

export function ViewModeToggle() {
  return (
    <Segmented
      value={viewModeStore.useStore()}
      onChange={viewModeStore.write}
      options={VIEW_MODES}
    />
  );
}

// The views of a folder page: the tree, and the views of the Documents page.
export function FolderViewModeToggle() {
  return (
    <Segmented<FolderViewMode>
      value={folderViewModeStore.useStore()}
      onChange={folderViewModeStore.write}
      options={[
        { value: "tree", label: "browse.treeView", icon: ListTree },
        ...VIEW_MODES,
      ]}
    />
  );
}

export function SortOrderToggle({ folderId }: { folderId: string }) {
  const orders = folderSortStore.useStore();
  return (
    <Segmented<SortOrder>
      value={orders[folderId] || "name"}
      onChange={(order) => folderSortStore.write({ ...orders, [folderId]: order })}
      options={[
        { value: "recent", label: "browse.sortRecent", icon: Clock },
        { value: "name", label: "browse.sortName", icon: ArrowDownAZ },
      ]}
    />
  );
}

// A segmented control, as in Slash: the muted track holds a raised choice.
function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ViewLabel; icon: LucideIcon }[];
}) {
  const t = useT();
  return (
    <div className="flex shrink-0 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] dark:ring-transparent">
      {options.map(({ value: option, label, icon: Icon }) => (
        <Tooltip key={option} label={t(label)}>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-[6px] text-[var(--color-fg-muted)] aria-pressed:bg-[var(--color-surface)] aria-pressed:text-[var(--color-fg)] aria-pressed:shadow-[var(--shadow-border)]"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            aria-label={t(label)}
          >
            <Icon className="h-4 w-4" />
          </Button>
        </Tooltip>
      ))}
    </div>
  );
}
