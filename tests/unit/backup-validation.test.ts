import {
  BackupValidationError,
  parseBackupJson,
  validateBackupValue,
} from "../../src/integrations/storage";
import type {
  Article,
  BackupFile,
  Highlight,
} from "../../src/shared/domain";

const EXPORTED_AT = "2026-07-30T08:00:00.000Z";

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: "article-1",
    title: "A valid article",
    sourceUrl: "https://example.com/article",
    language: "en",
    contentJson: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Alpha beta gamma." }],
        },
      ],
    },
    plainText: "Alpha beta gamma.",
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
  return {
    formatVersion: 3,
    exportedAt: EXPORTED_AT,
    articles: [makeArticle()],
    highlights: [makeHighlight()],
    settings: [
      {
        key: "reader",
        value: { fontSize: 18 },
        schemaVersion: 1,
        updatedAt: "2026-07-30T07:20:00.000Z",
      },
    ],
    vocabulary: [],
    checkIns: [],
    ...overrides,
  };
}

describe("parseBackupJson", () => {
  it("parses a complete backup and returns preview counts", () => {
    const preview = parseBackupJson(JSON.stringify(makeBackup()));

    expect(preview.articleCount).toBe(1);
    expect(preview.highlightCount).toBe(1);
    expect(preview.settingCount).toBe(1);
    expect(preview.vocabularyCount).toBe(0);
    expect(preview.checkInCount).toBe(0);
    expect(preview.exportedAt).toBe(EXPORTED_AT);
    expect(preview.backup.settings).toHaveLength(1);
  });

  it("accepts valid UTC timestamps with or without milliseconds", () => {
    const backup = makeBackup({
      exportedAt: "2026-07-30T08:00:00Z",
      articles: [
        makeArticle({
          createdAt: "2026-07-30T07:00:00Z",
          updatedAt: "2026-07-30T07:00:00.1Z",
        }),
      ],
      highlights: [],
      settings: [],
    });

    expect(validateBackupValue(backup).exportedAt).toBe(
      "2026-07-30T08:00:00Z",
    );
  });

  it.each([
    ["", "备份文件为空"],
    ["{", "不是有效的 JSON"],
    [JSON.stringify({ ...makeBackup(), formatVersion: 99 }), "只支持版本"],
    [
      JSON.stringify({ ...makeBackup(), unexpected: true }),
      "存在不支持的字段",
    ],
  ])("rejects invalid root input", (text, expectedMessage) => {
    expect(() => parseBackupJson(text)).toThrow(expectedMessage);
  });

  it("rejects malformed timestamps and unsafe URLs", () => {
    const invalidTimestamp = makeBackup({
      exportedAt: "2026-02-31T08:00:00.000Z",
    });
    expect(() => validateBackupValue(invalidTimestamp)).toThrow(
      "ISO 8601 UTC",
    );

    const unsafeArticle = makeArticle({
      sourceUrl: "javascript:alert(1)",
    });
    expect(() =>
      validateBackupValue(
        makeBackup({
          articles: [unsafeArticle],
        }),
      ),
    ).toThrow("只允许不含凭据");
  });

  it("rejects unsafe links inside structured article content", () => {
    const article = makeArticle({
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "click",
                marks: [
                  {
                    type: "link",
                    attrs: { href: "javascript:alert(1)" },
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    expect(() =>
      validateBackupValue(makeBackup({ articles: [article] })),
    ).toThrow("只允许不含凭据");
  });

  it("rejects unknown nodes and invalid document nesting", () => {
    const unknownNodeArticle = makeArticle({
      contentJson: {
        type: "doc",
        content: [{ type: "unsupportedMediaNode", attrs: { src: "https://example.com/x" } }],
      },
    });
    expect(() =>
      validateBackupValue(
        makeBackup({ articles: [unknownNodeArticle], highlights: [] }),
      ),
    ).toThrow("不符合当前文章文档结构");

    const validImageArticle = makeArticle({
      contentJson: {
        type: "doc",
        content: [{ type: "image", attrs: { src: "https://example.com/valid.png" } }],
      },
    });
    expect(
      validateBackupValue(
        makeBackup({ articles: [validImageArticle], highlights: [] }),
      ).articles[0]?.contentJson,
    ).toEqual(validImageArticle.contentJson);

    const invalidNestingArticle = makeArticle({
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "nested" }],
              },
            ],
          },
        ],
      },
    });
    expect(() =>
      validateBackupValue(
        makeBackup({ articles: [invalidNestingArticle], highlights: [] }),
      ),
    ).toThrow("不符合当前文章文档结构");
  });

  it("rejects duplicate IDs, dangling references, and version mismatch", () => {
    expect(() =>
      validateBackupValue(
        makeBackup({
          articles: [makeArticle(), makeArticle()],
          highlights: [],
        }),
      ),
    ).toThrow("重复");

    expect(() =>
      validateBackupValue(
        makeBackup({
          highlights: [makeHighlight({ articleId: "missing" })],
        }),
      ),
    ).toThrow("引用的文章不存在");

    expect(() =>
      validateBackupValue(
        makeBackup({
          highlights: [makeHighlight({ articleContentVersion: 2 })],
        }),
      ),
    ).toThrow("与文章内容版本不一致");
  });

  it("allows adjacent highlights and rejects overlaps or out-of-range positions", () => {
    expect(() =>
      validateBackupValue(
        makeBackup({
          highlights: [
            makeHighlight(),
            makeHighlight({
              id: "highlight-2",
              from: 6,
              to: 10,
              selectedText: "beta",
            }),
          ],
        }),
      ),
    ).not.toThrow();

    expect(() =>
      validateBackupValue(
        makeBackup({
          highlights: [
            makeHighlight(),
            makeHighlight({
              id: "highlight-2",
              from: 5,
              to: 10,
              selectedText: " beta",
            }),
          ],
        }),
      ),
    ).toThrow("重叠");

    expect(() =>
      validateBackupValue(
        makeBackup({
          highlights: [makeHighlight({ to: 100 })],
        }),
      ),
    ).toThrow("超出文章文档位置范围");
  });

  it("rejects non-JSON values and cyclic objects passed directly", () => {
    const backup = makeBackup();
    backup.settings[0]!.value = Number.NaN;
    expect(() => validateBackupValue(backup)).toThrow("有限值");

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    backup.settings[0]!.value = cyclic;
    expect(() => validateBackupValue(backup)).toThrow("循环引用");
  });

  it("returns a detached validated copy", () => {
    const original = makeBackup();
    const validated = validateBackupValue(original);

    (original.articles[0]!.contentJson.content![0]!.content![0] as {
      text: string;
    }).text = "changed";
    (
      original.settings[0]!.value as {
        fontSize: number;
      }
    ).fontSize = 99;

    expect(
      validated.articles[0]!.contentJson.content![0]!.content![0]!.text,
    ).toBe("Alpha beta gamma.");
    expect(validated.settings[0]!.value).toEqual({ fontSize: 18 });
  });

  it("exposes a path on validation errors", () => {
    try {
      parseBackupJson(
        JSON.stringify(makeBackup({ exportedAt: "not-a-date" })),
      );
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(BackupValidationError);
      expect((error as BackupValidationError).path).toBe("$.exportedAt");
    }
  });

  it("supports phrase kind, normalizes aliases, and gracefully falls back unknown kinds to other", () => {
    const backupWithPhrase = makeBackup({
      highlights: [
        makeHighlight({ id: "h-word", kind: "word", from: 1, to: 6, selectedText: "Alpha" }),
        makeHighlight({ id: "h-phrase", kind: "phrase", from: 7, to: 11, selectedText: "beta" }),
        makeHighlight({
          id: "h-alias",
          kind: "短语" as unknown as "word",
          from: 12,
          to: 17,
          selectedText: "gamma",
        }),
      ],
    });

    const parsed = validateBackupValue(backupWithPhrase);
    expect(parsed.highlights[0]?.kind).toBe("word");
    expect(parsed.highlights[1]?.kind).toBe("phrase");
    expect(parsed.highlights[2]?.kind).toBe("phrase");

    // 未知或自定义高亮类型平滑回退为 "other"，不抛出异常
    const backupWithUnknownKind = makeBackup({
      highlights: [
        makeHighlight({
          id: "h-unknown",
          kind: "unsupported-custom-kind" as unknown as "word",
          from: 1,
          to: 6,
          selectedText: "Alpha",
        }),
      ],
    });

    const parsedUnknown = validateBackupValue(backupWithUnknownKind);
    expect(parsedUnknown.highlights[0]?.kind).toBe("other");
  });
});
