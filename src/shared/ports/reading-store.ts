import type {
  AppSetting,
  Article,
  ArticleContentUpdateInput,
  ArticleMetadataInput,
  BackupFile,
  CheckInRecord,
  Highlight,
  HighlightKind,
  NewHighlightInput,
  NewVocabularyWordInput,
  VocabularyWord,
} from "../domain";

export interface ReadingStore {
  listArticles(search?: string): Promise<Article[]>;
  getArticle(id: string): Promise<Article | undefined>;
  createArticle(article: Article): Promise<void>;
  updateArticleMetadata(
    id: string,
    metadata: ArticleMetadataInput,
  ): Promise<Article>;
  updateArticleContent(
    id: string,
    content: ArticleContentUpdateInput,
  ): Promise<Article>;
  deleteArticle(id: string): Promise<void>;

  listHighlights(): Promise<Highlight[]>;
  listHighlightsByArticle(articleId: string): Promise<Highlight[]>;
  getHighlight(id: string): Promise<Highlight | undefined>;
  createHighlight(input: NewHighlightInput): Promise<Highlight>;
  updateHighlightKind(id: string, kind: HighlightKind): Promise<Highlight>;
  updateHighlightNote(id: string, note: string): Promise<Highlight>;
  deleteHighlight(id: string): Promise<void>;

  listSettings(): Promise<AppSetting[]>;
  exportData(): Promise<BackupFile>;
  importData(backup: BackupFile): Promise<void>;
  mergeImportData(backup: BackupFile): Promise<void>;

  // 英语生词本 (Vocabulary)
  listVocabulary(filter?: {
    status?: "learning" | "mastered";
    dueOnly?: boolean;
    referenceDate?: string;
  }): Promise<VocabularyWord[]>;
  getVocabularyWord(id: string): Promise<VocabularyWord | undefined>;
  getVocabularyWordByWord(word: string): Promise<VocabularyWord | undefined>;
  createVocabularyWord(input: NewVocabularyWordInput): Promise<VocabularyWord>;
  updateVocabularyWord(
    id: string,
    updates: Partial<Pick<VocabularyWord, "meaning" | "phonetic" | "sourceSentence" | "status">>,
  ): Promise<VocabularyWord>;
  reviewVocabularyWord(
    id: string,
    result: "forgot" | "vague" | "remembered",
  ): Promise<VocabularyWord>;
  deleteVocabularyWord(id: string): Promise<void>;

  // 每日打卡与学习进度 (Check-in)
  listCheckIns(): Promise<CheckInRecord[]>;
  getCheckIn(date: string): Promise<CheckInRecord | undefined>;
  recordLearningProgress(progress: {
    reviewedDelta?: number;
    learnedDelta?: number;
    readArticlesDelta?: number;
    date?: string;
  }): Promise<CheckInRecord>;
  manualCheckIn(date?: string): Promise<CheckInRecord>;
  updateCheckInNote(date: string, note: string): Promise<CheckInRecord>;
}
