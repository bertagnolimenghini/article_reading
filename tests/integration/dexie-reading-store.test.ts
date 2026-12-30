import type {
  Article,
  BackupFile,
  Highlight,
} from "../../src/shared/domain";
import {
  ArticleContentVersionError,
  DexieReadingStore,
  HighlightConflictError,
  ReadingDatabase,
  StoredEntityNotFoundError,
} from "../../src/integrations/storage";

const BASE_TIME = "2026-07-30T08:00:00.000Z";
let databaseSequence = 0;

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: "article-1",
    title: "Alpha article",
    sourceUrl: null,
    language: "en",
    contentJson: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Alpha beta gamma delta." }],
        },
      ],
    },
    plainText: "Alpha beta gamma delta.",
    contentVersion: 1,
    schemaVersion: 1,
    createdAt: "2026-07-30T07:00:00.000Z",
    updatedAt: "2026-07-30T07:00:00.000Z",
    ...overrides,
  };
}

function makeHighlight(
  overrides: Partial<Highlight> = {},
): Highlight {
  return {
    id: "highlight-1",
    articleId: "article-1",
    kind: "word",
    from: 1,
    to: 6,
    selectedText: "Alpha",
    prefixText: "",
    suffixText: " beta",
    articleContentVersion: 1,
    createdAt: "2026-07-30T07:10:00.000Z",
    updatedAt: "2026-07-30T07:10:00.000Z",
    ...overrides,
  };
}

function makeBackup(overrides: Partial<BackupFile> = {}): BackupFile {
  const article = makeArticle({
    id: "restored-article",
    title: "Restored article",
  });
  return {
    formatVersion: 1,
    exportedAt: BASE_TIME,
    articles: [article],
    highlights: [
      makeHighlight({
        id: "restored-highlight",
        articleId: article.id,
      }),
    ],
    settings: [
      {
        key: "reader",
        value: { fontSize: 18 },
        schemaVersion: 1,
        updatedAt: "2026-07-30T07:20:00.000Z",
      },
    ],
    ...overrides,
  };
}

function createHarness() {
  databaseSequence += 1;
  const database = new ReadingDatabase(
    `article-reading-test-${databaseSequence}`,
  );
  const store = new DexieReadingStore(database, {
    now: () => new Date(BASE_TIME),
  });
  return { database, store };
}

describe("DexieReadingStore", () => {
  const databases: ReadingDatabase[] = [];

  function setupHarness() {
    const harness = createHarness();
    databases.push(harness.database);
    return harness;
  }

  afterEach(async () => {
    await Promise.all(
      databases.splice(0).map(async (database) => {
        database.close();
        await database.delete();
      }),
    );
  });

  it("creates, searches, sorts, and updates article metadata without changing content", async () => {
    const { store } = setupHarness();
    const older = makeArticle();
    const newer = makeArticle({
      id: "article-2",
      title: "中文 Beta",
      language: "zh",
      createdAt: "2026-07-30T07:30:00.000Z",
      updatedAt: "2026-07-30T07:30:00.000Z",
    });

    await store.createArticle(older);
    await store.createArticle(newer);

    await expect(store.listArticles()).resolves.toMatchObject([
      { id: "article-2" },
      { id: "article-1" },
    ]);
    await expect(store.listArticles(" beta ")).resolves.toMatchObject([
      { id: "article-2" },
    ]);

    const updated = await store.updateArticleMetadata("article-1", {
      title: " Updated title ",
      sourceUrl: "https://example.com/updated",
      language: "mixed",
    });

    expect(updated).toMatchObject({
      title: "Updated title",
      sourceUrl: "https://example.com/updated",
      language: "mixed",
      updatedAt: BASE_TIME,
      contentJson: older.contentJson,
      contentVersion: older.contentVersion,
    });
    await expect(
      store.updateArticleMetadata("missing", {
        title: "Missing",
        sourceUrl: null,
        language: "unknown",
      }),
    ).rejects.toBeInstanceOf(StoredEntityNotFoundError);
  });

  it("rejects empty titles when creating an article or editing metadata", async () => {
    const { store } = setupHarness();

    await expect(
      store.createArticle(
        makeArticle({
          title: " \n\u200B\u2060\t ",
        }),
      ),
    ).rejects.toThrow("必须包含可读文字");

    await store.createArticle(makeArticle());
    await expect(
      store.updateArticleMetadata("article-1", {
        title: " \n\t ",
        sourceUrl: null,
        language: "en",
      }),
    ).rejects.toThrow("文章标题不得为空");
  });

  it("creates adjacent highlights in position order and rejects overlap or stale versions", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());

    await store.createHighlight(makeHighlight({ from: 7, to: 11 }));
    await store.createHighlight(
      makeHighlight({
        id: "highlight-2",
        from: 1,
        to: 7,
        selectedText: "Alpha ",
      }),
    );

    await expect(
      store.listHighlightsByArticle("article-1"),
    ).resolves.toMatchObject([
      { id: "highlight-2", from: 1, to: 7 },
      { id: "highlight-1", from: 7, to: 11 },
    ]);

    await expect(
      store.createHighlight(
        makeHighlight({
          id: "overlap",
          from: 6,
          to: 8,
          selectedText: " b",
        }),
      ),
    ).rejects.toBeInstanceOf(HighlightConflictError);

    await expect(
      store.createHighlight(
        makeHighlight({
          id: "stale",
          from: 12,
          to: 17,
          selectedText: "gamma",
          articleContentVersion: 2,
        }),
      ),
    ).rejects.toBeInstanceOf(ArticleContentVersionError);
  });

  it("updates and deletes highlights", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(makeHighlight());

    const updated = await store.updateHighlightKind(
      "highlight-1",
      "sentence",
    );
    expect(updated).toMatchObject({
      kind: "sentence",
      updatedAt: BASE_TIME,
    });

    const updatedPhrase = await store.updateHighlightKind(
      "highlight-1",
      "phrase",
    );
    expect(updatedPhrase).toMatchObject({
      kind: "phrase",
      updatedAt: BASE_TIME,
    });

    const updatedAlias = await store.updateHighlightKind(
      "highlight-1",
      "短语" as unknown as "word",
    );
    expect(updatedAlias).toMatchObject({
      kind: "phrase",
      updatedAt: BASE_TIME,
    });

    await store.deleteHighlight("highlight-1");
    await expect(store.getHighlight("highlight-1")).resolves.toBeUndefined();
  });

  it("deletes an article and its highlights in one transaction", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(makeHighlight());

    await store.deleteArticle("article-1");

    await expect(store.getArticle("article-1")).resolves.toBeUndefined();
    await expect(
      store.listHighlightsByArticle("article-1"),
    ).resolves.toEqual([]);
  });

  it("restores the article and highlights if cascade deletion fails", async () => {
    const { database, store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(makeHighlight());

    database.articles.hook("deleting", (primaryKey) => {
      if (primaryKey === "article-1") {
        throw new Error("simulated delete failure");
      }
    });

    await expect(store.deleteArticle("article-1")).rejects.toThrow(
      "simulated delete failure",
    );
    await expect(store.getArticle("article-1")).resolves.toBeDefined();
    await expect(
      store.listHighlightsByArticle("article-1"),
    ).resolves.toMatchObject([{ id: "highlight-1" }]);
  });

  it("exports a consistent snapshot and replaces all data on import", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(makeHighlight());

    const exported = await store.exportData();
    expect(exported).toMatchObject({
      formatVersion: 3,
      exportedAt: BASE_TIME,
      articles: [{ id: "article-1" }],
      highlights: [{ id: "highlight-1" }],
      settings: [],
    });

    await store.importData(makeBackup());

    await expect(store.listArticles()).resolves.toMatchObject([
      { id: "restored-article" },
    ]);
    await expect(store.listHighlights()).resolves.toMatchObject([
      { id: "restored-highlight", articleId: "restored-article" },
    ]);
    await expect(store.listSettings()).resolves.toEqual([
      expect.objectContaining({ key: "reader" }),
    ]);
  });

  it("validates an import completely before mutating existing data", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());

    const invalidBackup = makeBackup({
      highlights: [
        makeHighlight({
          id: "dangling",
          articleId: "missing",
        }),
      ],
    });

    await expect(store.importData(invalidBackup)).rejects.toThrow(
      "引用的文章不存在",
    );
    await expect(store.listArticles()).resolves.toMatchObject([
      { id: "article-1" },
    ]);
  });

  it("rolls back the full replacement if a write fails mid-transaction", async () => {
    const { database, store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(makeHighlight());

    database.articles.hook("creating", (_primaryKey, article) => {
      if (article.id === "restored-article") {
        throw new Error("simulated write failure");
      }
    });

    await expect(store.importData(makeBackup())).rejects.toThrow(
      "simulated write failure",
    );
    await expect(store.listArticles()).resolves.toMatchObject([
      { id: "article-1" },
    ]);
    await expect(store.listHighlights()).resolves.toMatchObject([
      { id: "highlight-1", articleId: "article-1" },
    ]);
    await expect(store.listSettings()).resolves.toEqual([]);
  });

  it("creates, reviews and advances vocabulary words according to forgetting curve", async () => {
    const { store } = setupHarness();

    const created = await store.createVocabularyWord({
      word: "Academic",
      phonetic: "/ˌæk.əˈdem.ɪk/",
      meaning: "学术的",
      sourceSentence: "This is an academic discussion.",
    });

    expect(created.word).toBe("academic");
    expect(created.stage).toBe(0);
    expect(created.status).toBe("learning");
    expect(created.reviewCount).toBe(0);

    // 检查自动记录了当日打卡
    const checkIns = await store.listCheckIns();
    expect(checkIns.length).toBeGreaterThan(0);
    expect(checkIns[0]?.learnedCount).toBe(1);
    expect(checkIns[0]?.isCompleted).toBe(true);

    // 第一次复习：记住了 -> stage 1
    const reviewed1 = await store.reviewVocabularyWord(
      created.id,
      "remembered",
    );
    expect(reviewed1.stage).toBe(1);
    expect(reviewed1.reviewCount).toBe(1);

    // 第二次复习：记住了 -> stage 2
    const reviewed2 = await store.reviewVocabularyWord(
      created.id,
      "remembered",
    );
    expect(reviewed2.stage).toBe(2);

    // 第三次复习：忘记了 -> stage 退回 1
    const reviewed3 = await store.reviewVocabularyWord(
      created.id,
      "forgot",
    );
    expect(reviewed3.stage).toBe(1);

    // 导出备份包含 vocabulary 和 checkIns
    const backup = await store.exportData();
    expect(backup.vocabulary?.length).toBe(1);
    expect(backup.checkIns?.length).toBe(1);
  });

  it("updates article content atomically, bumps contentVersion, reanchors untouched highlights, and rolls back on failure", async () => {
    const { store } = setupHarness();
    await store.createArticle(makeArticle());
    await store.createHighlight(
      makeHighlight({
        id: "hl-keep",
        from: 7,
        to: 11,
        selectedText: "beta",
        prefixText: "Alpha ",
        suffixText: " gamma delta.",
      }),
    );
    await store.createHighlight(
      makeHighlight({
        id: "hl-edited",
        from: 1,
        to: 6,
        selectedText: "Alpha",
        prefixText: "",
        suffixText: " beta",
        note: "保留的批注",
      }),
    );

    const updated = await store.updateArticleContent("article-1", {
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Prefix Alpha2 beta gamma delta." }],
          },
        ],
      },
      plainText: "Prefix Alpha2 beta gamma delta.",
      highlightUpdates: [
        {
          id: "hl-keep",
          from: 15,
          to: 19,
          prefixText: "Prefix Alpha2 ",
          suffixText: " gamma delta.",
        },
      ],
    });

    expect(updated.contentVersion).toBe(2);
    expect(updated.plainText).toBe("Prefix Alpha2 beta gamma delta.");

    const keep = await store.getHighlight("hl-keep");
    expect(keep?.articleContentVersion).toBe(2);
    expect(keep?.from).toBe(15);
    expect(keep?.to).toBe(19);

    const edited = await store.getHighlight("hl-edited");
    expect(edited?.articleContentVersion).toBe(1);
    expect(edited?.note).toBe("保留的批注");

    // 失败时事务回滚，原有正文与版本号保持不变
    await expect(
      store.updateArticleContent("article-1", {
        contentJson: {
          type: "doc",
          content: [{ type: "paragraph", content: [{ type: "text", text: "   " }] }],
        },
        plainText: "   ",
      }),
    ).rejects.toThrow();

    const afterFailure = await store.getArticle("article-1");
    expect(afterFailure?.contentVersion).toBe(2);
    expect(afterFailure?.plainText).toBe("Prefix Alpha2 beta gamma delta.");
  });
});
