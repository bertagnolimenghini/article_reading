import {
  filterArticlesByTitle,
  filterHighlightsByKind,
  groupHighlightsByArticle,
  sortArticlesByUpdatedAt,
  sortHighlightsByPosition,
} from "../../src/modules/collections";
import type { Article, Highlight } from "../../src/shared/domain";

function makeArticle(
  id: string,
  title: string,
  updatedAt: string,
): Article {
  return {
    id,
    title,
    sourceUrl: null,
    language: "unknown",
    contentJson: { type: "doc", content: [] },
    plainText: "",
    contentVersion: 1,
    schemaVersion: 1,
    createdAt: updatedAt,
    updatedAt,
  };
}

function makeHighlight(
  id: string,
  articleId: string,
  kind: Highlight["kind"],
  from: number,
): Highlight {
  return {
    id,
    articleId,
    kind,
    from,
    to: from + 2,
    selectedText: id,
    prefixText: "",
    suffixText: "",
    articleContentVersion: 1,
    createdAt: "2026-07-30T00:00:00.000Z",
    updatedAt: "2026-07-30T00:00:00.000Z",
  };
}

describe("文章和高亮归集", () => {
  const older = makeArticle(
    "article-1",
    "Reading Notes",
    "2026-07-29T00:00:00.000Z",
  );
  const newer = makeArticle(
    "article-2",
    "中文阅读",
    "2026-07-30T00:00:00.000Z",
  );
  const highlights = [
    makeHighlight("h-2", "article-2", "sentence", 8),
    makeHighlight("h-1", "article-2", "word", 2),
    makeHighlight("h-3", "article-1", "word", 4),
    makeHighlight("orphan", "missing", "word", 1),
  ];

  it("按最近更新排序且不修改原数组", () => {
    const input = [older, newer];
    expect(sortArticlesByUpdatedAt(input).map((article) => article.id)).toEqual([
      "article-2",
      "article-1",
    ]);
    expect(input.map((article) => article.id)).toEqual([
      "article-1",
      "article-2",
    ]);
  });

  it("按标题执行包含搜索", () => {
    expect(
      filterArticlesByTitle([older, newer], " reading ").map(
        (article) => article.id,
      ),
    ).toEqual(["article-1"]);
    expect(filterArticlesByTitle([older, newer], "中文")).toEqual([newer]);
    expect(
      filterArticlesByTitle(
        [makeArticle("article-3", "Reading   Notes", older.updatedAt)],
        "reading notes",
      ).map((article) => article.id),
    ).toEqual(["article-3"]);
  });

  it("按类型筛选并按正文位置排序", () => {
    expect(
      filterHighlightsByKind(highlights, "word").map(
        (highlight) => highlight.id,
      ),
    ).toEqual(["h-1", "h-3", "orphan"]);
    expect(
      sortHighlightsByPosition(highlights.slice(0, 2)).map(
        (highlight) => highlight.id,
      ),
    ).toEqual(["h-1", "h-2"]);
  });

  it("按文章更新时间分组，并在组内按正文位置排序", () => {
    const groups = groupHighlightsByArticle(
      [older, newer],
      highlights,
      "all",
    );

    expect(groups.map((group) => group.article.id)).toEqual([
      "article-2",
      "article-1",
    ]);
    expect(groups[0]?.highlights.map((highlight) => highlight.id)).toEqual([
      "h-1",
      "h-2",
    ]);
    expect(groups.flatMap((group) => group.highlights)).not.toContainEqual(
      expect.objectContaining({ id: "orphan" }),
    );
  });
});
