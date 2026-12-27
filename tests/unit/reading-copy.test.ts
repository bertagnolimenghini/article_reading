import { createReadingCopy } from "../../src/modules/exports";
import type { Article, Highlight } from "../../src/shared/domain";

const article: Article = {
  id: "article-1",
  title: "Reading Copy",
  sourceUrl: "https://example.com/reading-copy",
  language: "en",
  contentJson: {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Alpha beta." }],
      },
    ],
  },
  plainText: "Alpha beta.",
  contentVersion: 1,
  schemaVersion: 1,
  createdAt: "2026-08-12T01:00:00.000Z",
  updatedAt: "2026-08-12T01:00:00.000Z",
};

function createHighlight(overrides: Partial<Highlight>): Highlight {
  return {
    id: "highlight-1",
    articleId: article.id,
    kind: "word",
    from: 1,
    to: 6,
    selectedText: "Alpha",
    prefixText: "",
    suffixText: " beta.",
    articleContentVersion: 1,
    createdAt: "2026-08-12T01:10:00.000Z",
    updatedAt: "2026-08-12T01:10:00.000Z",
    ...overrides,
  };
}

describe("PDF 阅读副本模型", () => {
  it("只给有效高亮编号，并完整统计有效与失效记录中的批注", () => {
    const valid = createHighlight({
      note: "个人批注\n\nAI 翻译：阿尔法。",
    });
    const invalid = createHighlight({
      id: "highlight-invalid",
      articleContentVersion: 2,
      from: 7,
      note: "这条批注也必须保留。",
      selectedText: "beta",
      to: 11,
    });
    const otherArticle = createHighlight({
      articleId: "article-2",
      id: "other-article-highlight",
      note: "不能进入当前文章副本。",
    });

    const copy = createReadingCopy(
      article,
      [invalid, otherArticle, valid],
      "2026-08-12T02:00:00.000Z",
    );

    expect(copy.exportedAt).toBe("2026-08-12T02:00:00.000Z");
    expect(copy.numberedHighlights).toEqual([
      { highlight: valid, number: 1 },
    ]);
    expect(copy.invalidHighlights).toEqual([
      {
        highlight: invalid,
        reason: "文章内容版本已变化",
      },
    ]);
    expect(copy.noteCount).toBe(2);
  });
});
