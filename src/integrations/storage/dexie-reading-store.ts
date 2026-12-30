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
} from "../../shared/domain";
import { BACKUP_FORMAT_VERSION } from "../../shared/domain";
import type { ReadingStore } from "../../shared/ports/reading-store";
import {
  calculateNextReview,
  toLocalDateString,
} from "../../modules/vocabulary/ebbinghaus";
import {
  validateArticleValue,
  validateBackupValue,
  validateHighlightValue,
} from "./backup-validation";
import { ReadingDatabase } from "./database";

export class StoredEntityNotFoundError extends Error {
  constructor(
    entity: "article" | "highlight" | "vocabulary" | "checkIn",
    id: string,
  ) {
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

function requireHighlightKind(kind: HighlightKind | string): HighlightKind {
  if (
    kind === "word" ||
    kind === "phrase" ||
    kind === "sentence" ||
    kind === "other"
  ) {
    return kind;
  }
  if (typeof kind === "string") {
    const lower = kind.trim().toLowerCase();
    if (
      lower === "word" ||
      lower === "phrase" ||
      lower === "sentence" ||
      lower === "other"
    ) {
      return lower;
    }
    if (kind === "短语") return "phrase";
    if (kind === "单词") return "word";
    if (kind === "句子") return "sentence";
    if (kind === "其他") return "other";
  }
  throw new TypeError("高亮类型不受支持");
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

  async updateArticleContent(
    id: string,
    input: ArticleContentUpdateInput,
  ): Promise<Article> {
    return this.database.transaction(
      "rw",
      [this.database.articles, this.database.highlights],
      async () => {
        const article = await this.database.articles.get(id);
        if (!article) {
          throw new StoredEntityNotFoundError("article", id);
        }

        const now = this.now();
        const nextContentVersion = article.contentVersion + 1;
        const updatedArticle = validateArticleValue({
          ...article,
          contentJson: input.contentJson,
          plainText: input.plainText,
          contentVersion: nextContentVersion,
          updatedAt: getMonotonicTimestamp(article.updatedAt, now),
        });

        await this.database.articles.put(updatedArticle);

        const updates = input.highlightUpdates ?? [];
        if (updates.length > 0) {
          const existingHighlights = await this.database.highlights
            .where("articleId")
            .equals(id)
            .toArray();
          const existingById = new Map(
            existingHighlights.map((item) => [item.id, item]),
          );
          const validatedUpdates: Highlight[] = [];

          for (const patch of updates) {
            const current = existingById.get(patch.id);
            if (!current) {
              continue;
            }

            const candidate = validateHighlightValue({
              ...current,
              from: patch.from,
              to: patch.to,
              prefixText: patch.prefixText,
              suffixText: patch.suffixText,
              articleContentVersion: nextContentVersion,
              updatedAt: getMonotonicTimestamp(current.updatedAt, now),
            });

            assertHighlightPositionInDocument(candidate, updatedArticle);
            const conflict = validatedUpdates.find(
              (accepted) =>
                candidate.from < accepted.to && candidate.to > accepted.from,
            );
            if (conflict) {
              throw new HighlightConflictError(conflict.id);
            }

            validatedUpdates.push(candidate);
          }

          if (validatedUpdates.length > 0) {
            await this.database.highlights.bulkPut(validatedUpdates);
          }
        }

        return updatedArticle;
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
        this.database.vocabulary,
        this.database.checkIns,
      ],
      async () => {
        const [articles, highlights, settings, vocabulary, checkIns] =
          await Promise.all([
            this.database.articles.toArray(),
            this.database.highlights.toArray(),
            this.database.settings.toArray(),
            this.database.vocabulary.toArray(),
            this.database.checkIns.toArray(),
          ]);

        return validateBackupValue({
          formatVersion: BACKUP_FORMAT_VERSION,
          exportedAt: this.now().toISOString(),
          articles: articles.sort(compareArticles),
          highlights: highlights.sort(compareHighlights),
          settings: settings.sort(compareSettings),
          vocabulary: vocabulary.sort((a, b) => a.word.localeCompare(b.word)),
          checkIns: checkIns.sort((a, b) => b.date.localeCompare(a.date)),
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
        this.database.vocabulary,
        this.database.checkIns,
      ],
      async () => {
        await this.database.highlights.clear();
        await this.database.articles.clear();
        await this.database.settings.clear();
        await this.database.vocabulary.clear();
        await this.database.checkIns.clear();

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
        if (validatedBackup.vocabulary && validatedBackup.vocabulary.length > 0) {
          await this.database.vocabulary.bulkAdd(validatedBackup.vocabulary);
        }
        if (validatedBackup.checkIns && validatedBackup.checkIns.length > 0) {
          await this.database.checkIns.bulkAdd(validatedBackup.checkIns);
        }
      },
    );
  }

  async mergeImportData(backup: BackupFile): Promise<void> {
    const validatedBackup = validateBackupValue(backup);

    await this.database.transaction(
      "rw",
      [
        this.database.articles,
        this.database.highlights,
        this.database.settings,
        this.database.vocabulary,
        this.database.checkIns,
      ],
      async () => {
        if (validatedBackup.articles.length > 0) {
          await this.database.articles.bulkPut(validatedBackup.articles);
        }
        if (validatedBackup.highlights.length > 0) {
          await this.database.highlights.bulkPut(
            validatedBackup.highlights,
          );
        }
        if (validatedBackup.settings.length > 0) {
          await this.database.settings.bulkPut(validatedBackup.settings);
        }
        if (validatedBackup.vocabulary && validatedBackup.vocabulary.length > 0) {
          await this.database.vocabulary.bulkPut(validatedBackup.vocabulary);
        }
        if (validatedBackup.checkIns && validatedBackup.checkIns.length > 0) {
          await this.database.checkIns.bulkPut(validatedBackup.checkIns);
        }
      },
    );
  }

  async listVocabulary(filter?: {
    status?: "learning" | "mastered";
    dueOnly?: boolean;
    referenceDate?: string;
  }): Promise<VocabularyWord[]> {
    const words = await this.database.vocabulary.toArray();
    const refDate = filter?.referenceDate ?? toLocalDateString(this.now());
    return words
      .filter((w) => {
        if (filter?.status && w.status !== filter.status) {
          return false;
        }
        if (filter?.dueOnly && w.nextReviewAt > refDate) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.nextReviewAt.localeCompare(b.nextReviewAt) ||
          b.createdAt.localeCompare(a.createdAt),
      );
  }

  async getVocabularyWord(id: string): Promise<VocabularyWord | undefined> {
    return this.database.vocabulary.get(id);
  }

  async getVocabularyWordByWord(
    word: string,
  ): Promise<VocabularyWord | undefined> {
    const normalized = word.trim().toLowerCase();
    return this.database.vocabulary.where("word").equals(normalized).first();
  }

  async createVocabularyWord(
    input: NewVocabularyWordInput,
  ): Promise<VocabularyWord> {
    const normalizedWord = input.word.trim().toLowerCase();
    if (!normalizedWord) {
      throw new Error("单词内容不能为空");
    }
    const id = input.id ?? crypto.randomUUID();
    const nowStr = this.now().toISOString();
    const todayStr = toLocalDateString(this.now());

    const wordEntity: VocabularyWord = {
      id,
      word: normalizedWord,
      meaning: input.meaning.trim(),
      sourceSentence: input.sourceSentence.trim(),
      stage: 0,
      nextReviewAt: todayStr,
      reviewCount: 0,
      status: "learning",
      createdAt: nowStr,
      updatedAt: nowStr,
      ...(input.phonetic ? { phonetic: input.phonetic.trim() } : {}),
      ...(input.articleId ? { articleId: input.articleId } : {}),
      ...(input.highlightId ? { highlightId: input.highlightId } : {}),
    };

    await this.database.vocabulary.put(wordEntity);
    await this.recordLearningProgress({ learnedDelta: 1, date: todayStr });
    return wordEntity;
  }

  async updateVocabularyWord(
    id: string,
    updates: Partial<
      Pick<
        VocabularyWord,
        "meaning" | "phonetic" | "sourceSentence" | "status"
      >
    >,
  ): Promise<VocabularyWord> {
    const existing = await this.database.vocabulary.get(id);
    if (!existing) {
      throw new StoredEntityNotFoundError("vocabulary", id);
    }
    const updated: VocabularyWord = {
      ...existing,
      ...updates,
      updatedAt: this.now().toISOString(),
    };
    await this.database.vocabulary.put(updated);
    return updated;
  }

  async reviewVocabularyWord(
    id: string,
    result: "forgot" | "vague" | "remembered",
  ): Promise<VocabularyWord> {
    const existing = await this.database.vocabulary.get(id);
    if (!existing) {
      throw new StoredEntityNotFoundError("vocabulary", id);
    }
    const todayStr = toLocalDateString(this.now());
    const calc = calculateNextReview(existing.stage, result, todayStr);
    const updated: VocabularyWord = {
      ...existing,
      stage: calc.nextStage,
      nextReviewAt: calc.nextReviewDate,
      status: calc.status,
      lastReviewedAt: this.now().toISOString(),
      reviewCount: existing.reviewCount + 1,
      updatedAt: this.now().toISOString(),
    };

    await this.database.vocabulary.put(updated);
    await this.recordLearningProgress({ reviewedDelta: 1, date: todayStr });
    return updated;
  }

  async deleteVocabularyWord(id: string): Promise<void> {
    await this.database.vocabulary.delete(id);
  }

  async listCheckIns(): Promise<CheckInRecord[]> {
    const records = await this.database.checkIns.toArray();
    return records.sort((a, b) => b.date.localeCompare(a.date));
  }

  async getCheckIn(date: string): Promise<CheckInRecord | undefined> {
    return this.database.checkIns.where("date").equals(date).first();
  }

  async recordLearningProgress(progress: {
    reviewedDelta?: number;
    learnedDelta?: number;
    readArticlesDelta?: number;
    date?: string;
  }): Promise<CheckInRecord> {
    const date = progress.date ?? toLocalDateString(this.now());
    const existing = (await this.getCheckIn(date)) ?? {
      id: date,
      date,
      reviewedCount: 0,
      learnedCount: 0,
      readArticlesCount: 0,
      isCompleted: false,
    };

    const reviewedCount =
      existing.reviewedCount + (progress.reviewedDelta ?? 0);
    const learnedCount = existing.learnedCount + (progress.learnedDelta ?? 0);
    const readArticlesCount =
      existing.readArticlesCount + (progress.readArticlesDelta ?? 0);

    const shouldComplete =
      existing.isCompleted ||
      reviewedCount > 0 ||
      learnedCount > 0 ||
      readArticlesCount > 0;

    const record: CheckInRecord = {
      ...existing,
      reviewedCount,
      learnedCount,
      readArticlesCount,
      isCompleted: shouldComplete,
      ...(shouldComplete && !existing.completedAt
        ? { completedAt: this.now().toISOString() }
        : {}),
    };

    await this.database.checkIns.put(record);
    return record;
  }

  async manualCheckIn(date?: string): Promise<CheckInRecord> {
    const targetDate = date ?? toLocalDateString(this.now());
    const existing = (await this.getCheckIn(targetDate)) ?? {
      id: targetDate,
      date: targetDate,
      reviewedCount: 0,
      learnedCount: 0,
      readArticlesCount: 0,
      isCompleted: false,
    };

    const updated: CheckInRecord = {
      ...existing,
      isCompleted: true,
      completedAt: existing.completedAt ?? this.now().toISOString(),
    };

    await this.database.checkIns.put(updated);
    return updated;
  }

  async updateCheckInNote(date: string, note: string): Promise<CheckInRecord> {
    const existing = (await this.getCheckIn(date)) ?? {
      id: date,
      date,
      reviewedCount: 0,
      learnedCount: 0,
      readArticlesCount: 0,
      isCompleted: false,
    };

    const updated: CheckInRecord = {
      ...existing,
      note: note.trim() || undefined,
    };

    await this.database.checkIns.put(updated);
    return updated;
  }
}
