import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CHORD_HINTS, CHORD_KEYS } from "@/lib/esc-chord";
import { useDoc } from "./doc-context";
import { type MessageKey, useT } from "@/i18n";

const MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MAC_KEYS: Record<string, string> = { Mod: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧" };

// chord names keys that are held together, as the comment chip in the
// document does: ⌘⌥M on a Mac, and Ctrl+Alt+M elsewhere.
const chord = (...keys: string[]) =>
  MAC
    ? keys.map((key) => MAC_KEYS[key] ?? key).join("")
    : keys.map((key) => (key === "Mod" ? "Ctrl" : key)).join("+");

type Section = { title: MessageKey; rows: [keys: string[], label: MessageKey][] };

// The keys of Edit mode. They show only to editors.
const EDITING: Section = {
  title: "doc.editing",
  rows: [
    [["E"], "doc.editText"],
    [["C"], "doc.stopEditingComment"],
    [["Esc"], "doc.stopEditing"],
    [[chord("Mod", "B")], "doc.bold"],
    [[chord("Mod", "I")], "doc.italic"],
    [[chord("Mod", "K")], "doc.link"],
    [[chord("Mod", "Shift", "8")], "doc.bulletedList"],
    [[chord("Mod", "Shift", "7")], "doc.numberedList"],
    [[chord("Mod", "Z")], "doc.undo"],
    [[chord("Mod", "Shift", "Z")], "doc.redo"],
    [[chord("Shift", "Enter")], "doc.lineBreak"],
  ],
};

// Every document-page shortcut. Each kbd is one key, or keys held together.
// Keys in a row of kbds are pressed in turn. The Esc chords come from
// CHORD_KEYS, so a new chord shows here without an edit.
const SECTIONS: Section[] = [
  {
    title: "doc.escThenLetter",
    rows: CHORD_KEYS.map(({ key }) => [["Esc", key.toUpperCase()], CHORD_HINTS[key]]),
  },
  {
    title: "doc.reading",
    rows: [
      [["J"], "doc.scrollDown"],
      [["K"], "doc.scrollUp"],
      [[chord("Ctrl", "D")], "doc.halfPageDown"],
      [[chord("Ctrl", "U")], "doc.halfPageUp"],
      [["G", "G"], "doc.top"],
      [[chord("Shift", "G")], "doc.bottom"],
    ],
  },
  {
    title: "doc.comments",
    rows: [
      [["C"], "doc.commentOnSelection"],
      [["N"], "doc.nextThread"],
      [[chord("Shift", "N")], "doc.prevThread"],
      [["Esc"], "doc.stopPlacing"],
      [[chord("Mod", "Alt", "M")], "doc.commentOnEdit"],
      [[chord("Mod", "Enter")], "doc.postComment"],
    ],
  },
  {
    title: "doc.cursors",
    rows: [[["/"], "doc.chatAtCursor"]],
  },
];

// The hints of the Esc chords are lower case, for the keycast.
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // Every key of a section takes no names in braces.
  const t = useT() as (key: MessageKey) => string;
  const { canEdit } = useDoc();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("doc.keyboardShortcuts")}</DialogTitle>
          <DialogDescription>{t("doc.shortcutsDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {(canEdit ? [EDITING, ...SECTIONS] : SECTIONS).map((section) => (
            <section key={section.title}>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-fg-muted)]">
                {t(section.title)}
              </h3>
              <dl className="space-y-1.5 text-sm">
                {section.rows.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-4">
                    <dt>{capitalize(t(label))}</dt>
                    <dd className="flex gap-1">
                      {keys.map((key, index) => (
                        <kbd
                          key={index}
                          className="min-w-6 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-center font-mono text-xs"
                        >
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
