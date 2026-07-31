import type {
  AppSetting,
  Article,
  ArticleMetadataInput,
  BackupFile,
  Highlight,
  HighlightKind,
  NewHighlightInput,
} from "../domain";

export interface ReadingStore {
  listArticles(search?: string): Promise<Article[]>;
  getArticle(id: string): Promise<Article | undefined>;
  createArticle(article: Article): Promise<void>;
  updateArticleMetadata(
    id: string,
    metadata: ArticleMetadataInput,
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
}
