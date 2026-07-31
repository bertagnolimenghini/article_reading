import type { JSONContent } from "@tiptap/core";

export const ARTICLE_SCHEMA_VERSION = 1;
export const BACKUP_FORMAT_VERSION = 2;

export type ArticleLanguage = "zh" | "en" | "mixed" | "unknown";

export type HighlightKind = "word" | "sentence" | "other";

export interface Article {
  id: string;
  title: string;
  sourceUrl: string | null;
  language: ArticleLanguage;
  contentJson: JSONContent;
  plainText: string;
  contentVersion: number;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface Highlight {
  id: string;
  articleId: string;
  kind: HighlightKind;
  from: number;
  to: number;
  selectedText: string;
  prefixText: string;
  suffixText: string;
  note?: string;
  articleContentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppSetting {
  key: string;
  value: unknown;
  schemaVersion: number;
  updatedAt: string;
}

export interface BackupFile {
  formatVersion: number;
  exportedAt: string;
  articles: Article[];
  highlights: Highlight[];
  settings: AppSetting[];
}

export interface ArticleMetadataInput {
  title: string;
  sourceUrl: string | null;
  language: ArticleLanguage;
}

export interface NewHighlightInput {
  id: string;
  articleId: string;
  kind: HighlightKind;
  from: number;
  to: number;
  selectedText: string;
  prefixText: string;
  suffixText: string;
  note?: string;
  articleContentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupPreview {
  backup: BackupFile;
  articleCount: number;
  highlightCount: number;
  settingCount: number;
  exportedAt: string;
}
