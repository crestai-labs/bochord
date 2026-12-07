// The words of the bridge in the languages of the app. The bridge does not
// import the app (every file under bridge/ is part of its source hash), so it
// has its own small catalog. The app passes the language in the frame URL
// (bochord_lang) and in its bochord:theme message.

type Plural = { other: string } & Partial<
  Record<Exclude<Intl.LDMLPluralRule, "other">, string>
>;
type Entry = string | Plural;

const en = {
  saySomething: "Say something",
  cursorChat: "Cursor chat message",
  editingElsewhere: "You are editing in another tab",
  isEditing: "{name} is editing",
  you: "You",
  downloadTimedOut: "Download request timed out.",
  downloadRefused:
    "Download needs a click, a valid filename, and a file no larger than 20 MB. Please try again.",
  copied: "Copied",
  bold: "Bold",
  italic: "Italic",
  link: "Link",
  bulletedList: "Bulleted list",
  numberedList: "Numbered list",
  selectedActions: "Selected text actions",
  commentOnSelected: "Comment on selected text",
  comment: "Comment",
  commentKey: "Comment {key}",
  copyLinkToSelected: "Copy link to selected text",
  copyLinkToText: "Copy link to text",
  copyLinkTo: "Copy link to {name}",
  heading: "heading",
  copyLinkToHeading: "Copy link to heading",
  scriptWrites: "A script on the page writes this text.",
  fixed: "You cannot change this part of the page here.",
  editableScript: "A script on the page writes this text. You can change it here.",
  checkFailed: "Could not check this text.",
  tryAgain: "Try again",
  sameTextPlaces: {
    one: "This text shows in {count} place. Your change goes to all of them.",
    other: "This text shows in {count} places. Your change goes to all of them.",
  },
  askAgent: "Ask an agent to change this",
  pasteLink: "Paste a link, then press Enter",
  linkAddress: "Link address",
  removeLink: "Remove link",
  linksTo: "Links to {href}",
  linkScheme: "A link must start with http, https, mailto or #.",
  notLink: "This is not a link.",
  unsentComment: "Unsent comment",
  pinComment: "Comment",
  pinBeside: "Comment beside {name}",
  pinOn: "Comment on {name}",
  pinMoved: ", moved",
  pinReplies: { one: ", {count} reply", other: ", {count} replies" },
  pinUnread: ", unread",
  threads: { one: "{count} comment thread", other: "{count} comment threads" },
  placeSpot: "Click a spot, or use Tab and Enter. Esc to cancel.",
  placeNewSpot: "Click the new spot, or use Tab and Enter. Esc to cancel.",
} as const;

type Catalog = {
  [K in keyof typeof en]: (typeof en)[K] extends string ? string : Plural;
};

const ja: Catalog = {
  saySomething: "メッセージを入力",
  cursorChat: "カーソルチャットのメッセージ",
  editingElsewhere: "別のタブで編集中です",
  isEditing: "{name} が編集中",
  you: "あなた",
  downloadTimedOut: "ダウンロードの要求がタイムアウトしました。",
  downloadRefused:
    "ダウンロードには、クリック、正しいファイル名、20 MB 以下のファイルが必要です。もう一度お試しください。",
  copied: "コピーしました",
  bold: "太字",
  italic: "斜体",
  link: "リンク",
  bulletedList: "箇条書き",
  numberedList: "番号付きリスト",
  selectedActions: "選択したテキストの操作",
  commentOnSelected: "選択したテキストにコメント",
  comment: "コメント",
  commentKey: "コメント {key}",
  copyLinkToSelected: "選択したテキストへのリンクをコピー",
  copyLinkToText: "テキストへのリンクをコピー",
  copyLinkTo: "「{name}」へのリンクをコピー",
  heading: "見出し",
  copyLinkToHeading: "見出しへのリンクをコピー",
  scriptWrites: "このテキストはページのスクリプトが書いています。",
  fixed: "ページのこの部分はここでは変更できません。",
  editableScript:
    "このテキストはページのスクリプトが書いています。ここで変更できます。",
  checkFailed: "このテキストを確認できませんでした。",
  tryAgain: "再試行",
  sameTextPlaces: {
    other: "このテキストは {count} か所に表示されます。変更はすべてに反映されます。",
  },
  askAgent: "エージェントに変更を依頼",
  pasteLink: "リンクを貼り付けて Enter を押してください",
  linkAddress: "リンクのアドレス",
  removeLink: "リンクを削除",
  linksTo: "リンク先: {href}",
  linkScheme: "リンクは http、https、mailto、# のいずれかで始めてください。",
  notLink: "これはリンクではありません。",
  unsentComment: "未送信のコメント",
  pinComment: "コメント",
  pinBeside: "{name} の横のコメント",
  pinOn: "{name} へのコメント",
  pinMoved: "、移動済み",
  pinReplies: { other: "、返信 {count} 件" },
  pinUnread: "、未読",
  threads: { other: "コメントのスレッド {count} 件" },
  placeSpot:
    "場所をクリックするか、Tab と Enter で選んでください。Esc でキャンセルします。",
  placeNewSpot:
    "新しい場所をクリックするか、Tab と Enter で選んでください。Esc でキャンセルします。",
};

const zh: Catalog = {
  saySomething: "说点什么",
  cursorChat: "光标聊天消息",
  editingElsewhere: "你正在另一个标签页中编辑",
  isEditing: "{name} 正在编辑",
  you: "你",
  downloadTimedOut: "下载请求超时。",
  downloadRefused: "下载需要点击操作、有效的文件名，且文件不超过 20 MB。请重试。",
  copied: "已复制",
  bold: "粗体",
  italic: "斜体",
  link: "链接",
  bulletedList: "项目符号列表",
  numberedList: "编号列表",
  selectedActions: "所选文本的操作",
  commentOnSelected: "评论所选文本",
  comment: "评论",
  commentKey: "评论 {key}",
  copyLinkToSelected: "复制所选文本的链接",
  copyLinkToText: "复制文本链接",
  copyLinkTo: "复制“{name}”的链接",
  heading: "标题",
  copyLinkToHeading: "复制标题链接",
  scriptWrites: "此文本由页面上的脚本生成。",
  fixed: "无法在此处更改页面的这一部分。",
  editableScript: "此文本由页面上的脚本生成。你可以在此处更改。",
  checkFailed: "无法检查此文本。",
  tryAgain: "重试",
  sameTextPlaces: { other: "此文本显示在 {count} 处。你的更改将应用到所有位置。" },
  askAgent: "请智能体修改",
  pasteLink: "粘贴链接，然后按 Enter",
  linkAddress: "链接地址",
  removeLink: "移除链接",
  linksTo: "链接到 {href}",
  linkScheme: "链接必须以 http、https、mailto 或 # 开头。",
  notLink: "这不是链接。",
  unsentComment: "未发送的评论",
  pinComment: "评论",
  pinBeside: "{name} 旁的评论",
  pinOn: "关于 {name} 的评论",
  pinMoved: "，已移动",
  pinReplies: { other: "，{count} 条回复" },
  pinUnread: "，未读",
  threads: { other: "{count} 个评论讨论串" },
  placeSpot: "点击一个位置，或使用 Tab 和 Enter。按 Esc 取消。",
  placeNewSpot: "点击新的位置，或使用 Tab 和 Enter。按 Esc 取消。",
};

export const BRIDGE_CATALOGS = { en: en as Catalog, ja, zh };
export type BridgeLanguage = keyof typeof BRIDGE_CATALOGS;
export type BridgeKey = keyof typeof en;

const TAGS: Record<BridgeLanguage, string> = { en: "en", ja: "ja", zh: "zh-CN" };

function parse(value: unknown): BridgeLanguage | null {
  return value === "en" || value === "ja" || value === "zh" ? value : null;
}

function initial(): BridgeLanguage {
  try {
    return parse(new URLSearchParams(location.search).get("bochord_lang")) ?? "en";
  } catch {
    return "en";
  }
}

let current: BridgeLanguage = initial();
const listeners = new Set<() => void>();

export const bridgeLanguage = () => current;

// setBridgeLanguage takes the language of a bochord:theme message, and tells
// the parts that show words when it changes.
export function setBridgeLanguage(value: unknown): void {
  const lang = parse(value);
  if (!lang || lang === current) return;
  current = lang;
  listeners.forEach((listener) => listener());
}

// onBridgeLanguage calls listener on each change of the language.
export function onBridgeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// bt gives the words of key in the language of now, with vars in braces. A
// plural message takes the form for vars.count.
export function bt(key: BridgeKey, vars?: Record<string, string | number>): string {
  const entry: Entry = BRIDGE_CATALOGS[current][key] ?? BRIDGE_CATALOGS.en[key];
  let text: string;
  if (typeof entry === "string") text = entry;
  else {
    const count = typeof vars?.count === "number" ? vars.count : NaN;
    const form = Number.isNaN(count)
      ? "other"
      : new Intl.PluralRules(TAGS[current]).select(count);
    text = entry[form] ?? entry.other;
  }
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (hole, name: string) =>
    name in vars ? String(vars[name]) : hole,
  );
}
