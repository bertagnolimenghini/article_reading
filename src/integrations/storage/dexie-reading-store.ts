import type {
  AppSetting,
  Article,
  ArticleMetadataInput,
  BackupFile,
  Highlight,
  HighlightKind,
  NewHighlightInput,
} from "../../shared/domain";
import { BACKUP_FORMAT_VERSION } from "../../shared/domain";
import type { ReadingStore } from "../../shared/ports/reading-store";
import {
  validateArticleValue,
  validateBackupValue,
  validateHighlightValue,
} from "./backup-validation";
import { ReadingDatabase } from "./database";

export class StoredEntityNotFoundError extends Error {
  constructor(entity: "article" | "highlight", id: string) {
    super(`${entity} ${id} 不存在`);
    this.name = "StoredEntityNotFoundError";
  }
}

export class HighlightConflictError extends Error {
  readonly conflictingHighlightId: string;

  constructor(conflictingHighlightId: string) {
    super(`高亮与 ${conflictingHighlightId} 重叠`);
    this.name = "HighlightConflictError";
    this.conflictingHighlightId = conflictingHighlightId;
  }
}

export class ArticleContentVersionError extends Error {
  readonly expectedVersion: number;
  readonly receivedVersion: number;

  constructor(expectedVersion: number, receivedVersion: number) {
    super(
      `文章内容版本不一致：当前为 ${expectedVersion}，收到 ${receivedVersion}`,
    );
    this.name = "ArticleContentVersionError";
    this.expectedVersion = expectedVersion;
    this.receivedVersion = receivedVersion;
  }
}

export class HighlightPositionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HighlightPositionError";
  }
}

export interface DexieReadingStoreOptions {
  now?: () => Date;
}

function compareArticles(left: Article, right: Article): number {
  return (
    Date.parse(right.updatedAt) - Date.parse(left.updatedAt) ||
    Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
    left.id.localeCompare(right.id)
  );
}

function compareHighlights(left: Highlight, right: Highlight): number {
  return (
    left.articleId.localeCompare(right.articleId) ||
    left.from - right.from ||
    left.to - right.to ||
    Date.parse(left.createdAt) - Date.parse(right.createdAt) ||
    left.id.localeCompare(right.id)
  );
}

function compareSettings(left: AppSetting, right: AppSetting): number {
  return left.key.localeCompare(right.key);
}

function getMonotonicTimestamp(current: string, next: Date): string {
  const nextTimestamp = next.toISOString();
  return Date.parse(nextTimestamp) >= Date.parse(current)
    ? nextTimestamp
    : current;
}

function requireHighlightKind(kind: HighlightKind): HighlightKind {
  if (kind !== "word" && kind !== "sentence" && kind !== "other") {
    throw new TypeError("高亮类型不受支持");
  }
  return kind;
}

function normalizeMetadata(
  metadata: ArticleMetadataInput,
): ArticleMetadataInput {
  const title = metadata.title.trim();
  if (title.length === 0) {
    throw new TypeError("文章标题不得为空");
  }

  let sourceUrl = metadata.sourceUrl;
  if (sourceUrl !== null) {
    sourceUrl = sourceUrl.trim();
    let parsed: URL;
    try {
      parsed = new URL(sourceUrl);
    } catch {
      throw new TypeError("来源 URL 必须是绝对 URL");
    }
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.hostname.length === 0 ||
      parsed.username.length > 0 ||
      parsed.password.length > 0
    ) {
      throw new TypeError(
        "来源 URL 只允许不含凭据的 http 或 https 绝对 URL",
      );
    }
  }

  if (
    metadata.language !== "zh" &&
    metadata.language !== "en" &&
    metadata.language !== "mixed" &&
    metadata.language !== "unknown"
  ) {
    throw new TypeError("文章语言类型不受支持");
  }

  return {
    title,
    sourceUrl,
    language: metadata.language,
  };
}

function assertHighlightPositionInDocument(
  highlight: Highlight,
  article: Article,
): void {
  if (highlight.from < 0 || highlight.to <= highlight.from) {
    throw new HighlightPositionError("高亮位置必须满足 from < to");
  }

  const maxPosition = getDocumentContentSize(article.contentJson);
  if (highlight.to > maxPosition) {
    throw new HighlightPositionError("高亮位置超出文章文档范围");
  }
}

function getNodeSize(node: Article["contentJson"]): number {
  if (node.type === "text") {
    return node.text?.length ?? 0;
  }
  if (!node.content) {
    return 1;
  }
  return (
    node.content.reduce((total, child) => total + getNodeSize(child), 0) + 2
  );
}

function getDocumentContentSize(document: Article["contentJson"]): number {
  return (
    document.content?.reduce(
      (total, child) => total + getNodeSize(child),
      0,
    ) ?? 0
  );
}

export class DexieReadingStore implements ReadingStore {
  readonly database: ReadingDatabase;
  private readonly now: () => Date;

  constructor(
    database: ReadingDatabase,
    options: DexieReadingStoreOptions = {},
  ) {
    this.database = database;
    this.now = options.now ?? (() => new Date());
  }

  async listArticles(search = ""): Promise<Article[]> {
    const articles = await this.database.articles.toArray();
    const normalizedSearch = search.trim().toLocaleLowerCase();

    return articles
      .filter(
        (article) =>
          normalizedSearch.length === 0 ||
          article.title.toLocaleLowerCase().includes(normalizedSearch),
      )
      .sort(compareArticles);
  }

  getArticle(id: string): Promise<Article | undefined> {
    return this.database.articles.get(id);
  }

  async createArticle(article: Article): Promise<void> {
    const validatedArticle = validateArticleValue(article);
    await this.database.transaction(
      "rw",
      this.database.articles,
      async () => {
        await this.database.articles.add(validatedArticle);
      },
    );
  }

  async updateArticleMetadata(
    id: string,
    metadata: ArticleMetadataInput,
  ): Promise<Article> {
    const normalizedMetadata = normalizeMetadata(metadata);

    return this.database.transaction(
      "rw",
      this.database.articles,
      async () => {
        const article = await this.database.articles.get(id);
        if (!article) {
          throw new StoredEntityNotFoundError("article", id);
        }

        const updated = validateArticleValue({
          ...article,
          ...normalizedMetadata,
          updatedAt: getMonotonicTimestamp(article.updatedAt, this.now()),
        });
        await this.database.articles.put(updated);
        return updated;
      },
    );
  }

  async deleteArticle(id: string): Promise<void> {
    await this.database.transaction(
      "rw",
      [this.database.articles, this.database.highlights],
      async () => {
        await this.database.highlights.where("articleId").equals(id).delete();
        await this.database.articles.delete(id);
      },
    );
  }

  async listHighlights(): Promise<Highlight[]> {
    const highlights = await this.database.highlights.toArray();
    return highlights.sort(compareHighlights);
  }

  async listHighlightsByArticle(
    articleId: string,
  ): Promise<Highlight[]> {
    const highlights = await this.database.highlights
      .where("articleId")
      .equals(articleId)
      .toArray();
    return highlights.sort(compareHighlights);
  }

  getHighlight(id: string): Promise<Highlight | undefined> {
    return this.database.highlights.get(id);
  }

  async createHighlight(input: NewHighlightInput): Promise<Highlight> {
    const highlight = validateHighlightValue(input);

    return this.database.transaction(
      "rw",
      [this.database.articles, this.database.highlights],
      async () => {
        const article = await this.database.articles.get(
          highlight.articleId,
        );
        if (!article) {
          throw new StoredEntityNotFoundError(
            "article",
            highlight.articleId,
          );
        }
        if (
          highlight.articleContentVersion !== article.contentVersion
        ) {
          throw new ArticleContentVersionError(
            article.contentVersion,
            highlight.articleContentVersion,
          );
        }

        assertHighlightPositionInDocument(highlight, article);
        const existing = await this.database.highlights
          .where("articleId")
          .equals(highlight.articleId)
          .toArray();
        const conflict = existing.find(
          (candidate) =>
            highlight.from < candidate.to &&
            highlight.to > candidate.from,
        );
        if (conflict) {
          throw new HighlightConflictError(conflict.id);
        }

        await this.database.highlights.add(highlight);
        return highlight;
      },
    );
  }

  async updateHighlightKind(
    id: string,
    kind: HighlightKind,
  ): Promise<Highlight> {
    const validatedKind = requireHighlightKind(kind);

    return this.database.transaction(
      "rw",
      this.database.highlights,
      async () => {
        const highlight = await this.database.highlights.get(id);
        if (!highlight) {
          throw new StoredEntityNotFoundError("highlight", id);
        }

        const updated = validateHighlightValue({
          ...highlight,
          kind: validatedKind,
          updatedAt: getMonotonicTimestamp(
            highlight.updatedAt,
            this.now(),
          ),
        });
        await this.database.highlights.put(updated);
        return updated;
      },
    );
  }

  async updateHighlightNote(
    id: string,
    note: string,
  ): Promise<Highlight> {
    const validatedNote = note.trim();

    return this.database.transaction(
      "rw",
      this.database.highlights,
      async () => {
        const highlight = await this.database.highlights.get(id);
        if (!highlight) {
          throw new StoredEntityNotFoundError("highlight", id);
        }

        const updatedData: Record<string, unknown> = {
          ...highlight,
          updatedAt: getMonotonicTimestamp(
            highlight.updatedAt,
            this.now(),
          ),
        };
        if (validatedNote) {
          updatedData.note = validatedNote;
        } else {
          delete updatedData.note;
        }
        
        const updated = validateHighlightValue(updatedData);
        await this.database.highlights.put(updated);
        return updated;
      },
    );
  }

  async deleteHighlight(id: string): Promise<void> {
    await this.database.transaction(
      "rw",
      this.database.highlights,
      async () => {
        await this.database.highlights.delete(id);
      },
    );
  }

  async listSettings(): Promise<AppSetting[]> {
    const settings = await this.database.settings.toArray();
    return settings.sort(compareSettings);
  }

  async exportData(): Promise<BackupFile> {
    return this.database.transaction(
      "r",
      [
        this.database.articles,
        this.database.highlights,
        this.database.settings,
      ],
      async () => {
        const [articles, highlights, settings] = await Promise.all([
          this.database.articles.toArray(),
          this.database.highlights.toArray(),
          this.database.settings.toArray(),
        ]);

        return validateBackupValue({
          formatVersion: BACKUP_FORMAT_VERSION,
          exportedAt: this.now().toISOString(),
          articles: articles.sort(compareArticles),
          highlights: highlights.sort(compareHighlights),
          settings: settings.sort(compareSettings),
        });
      },
    );
  }

  async importData(backup: BackupFile): Promise<void> {
    const validatedBackup = validateBackupValue(backup);

    await this.database.transaction(
      "rw",
      [
        this.database.articles,
        this.database.highlights,
        this.database.settings,
      ],
      async () => {
        await this.database.highlights.clear();
        await this.database.articles.clear();
        await this.database.settings.clear();

        if (validatedBackup.articles.length > 0) {
          await this.database.articles.bulkAdd(validatedBackup.articles);
        }
        if (validatedBackup.highlights.length > 0) {
          await this.database.highlights.bulkAdd(
            validatedBackup.highlights,
          );
        }
        if (validatedBackup.settings.length > 0) {
          await this.database.settings.bulkAdd(validatedBackup.settings);
        }
      },
    );
  }
}
