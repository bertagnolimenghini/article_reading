import type { JSONContent } from "@tiptap/core";

export const ARTICLE_SCHEMA_VERSION = 1;
export const BACKUP_FORMAT_VERSION = 3;

export type ArticleLanguage = "zh" | "en" | "mixed" | "unknown";

export type HighlightKind = "word" | "phrase" | "sentence" | "other";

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

export interface VocabularyWord {
  id: string;
  word: string;
  phonetic?: string | undefined;
  meaning: string;
  sourceSentence: string;
  articleId?: string | undefined;
  highlightId?: string | undefined;
  stage: number;
  nextReviewAt: string;
  lastReviewedAt?: string | undefined;
  reviewCount: number;
  status: "learning" | "mastered";
  createdAt: string;
  updatedAt: string;
}

export interface NewVocabularyWordInput {
  id?: string | undefined;
  word: string;
  phonetic?: string | undefined;
  meaning: string;
  sourceSentence: string;
  articleId?: string | undefined;
  highlightId?: string | undefined;
}

export interface CheckInRecord {
  id: string;
  date: string;
  reviewedCount: number;
  learnedCount: number;
  readArticlesCount: number;
  isCompleted: boolean;
  completedAt?: string | undefined;
  note?: string | undefined;
}

export interface BackupFile {
  formatVersion: number;
  exportedAt: string;
  articles: Article[];
  highlights: Highlight[];
  settings: AppSetting[];
  vocabulary?: VocabularyWord[];
  checkIns?: CheckInRecord[];
}

export interface ArticleMetadataInput {
  title: string;
  sourceUrl: string | null;
  language: ArticleLanguage;
}

export interface HighlightReanchorUpdate {
  id: string;
  from: number;
  to: number;
  prefixText: string;
  suffixText: string;
}

export interface ArticleContentUpdateInput {
  contentJson: JSONContent;
  plainText: string;
  highlightUpdates?: HighlightReanchorUpdate[];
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
  vocabularyCount: number;
  checkInCount: number;
  exportedAt: string;
}
