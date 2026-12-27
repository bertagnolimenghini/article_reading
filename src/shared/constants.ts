import type { HighlightKind } from "./domain";

export const HIGHLIGHT_KIND_LABELS: Record<HighlightKind, string> = {
  word: "单词",
  phrase: "短语",
  sentence: "句子",
  other: "其他",
};

export const HIGHLIGHT_KIND_ORDER: HighlightKind[] = [
  "word",
  "phrase",
  "sentence",
  "other",
];

export const ARTICLE_LANGUAGE_LABELS = {
  zh: "中文",
  en: "英文",
  mixed: "中英混合",
  unknown: "未知",
} as const;
