import type {
  Article,
  Highlight,
  HighlightKind,
} from "../../shared/domain";

export type HighlightKindFilter = HighlightKind | "all";

export interface ArticleHighlightGroup {
  article: Article;
  highlights: Highlight[];
}

/**
 * 按最近更新时间倒序排列文章，并用标题和 ID 保证结果稳定。
 */
export function sortArticlesByUpdatedAt(
  articles: readonly Article[],
): Article[] {
  return [...articles].sort((first, second) => {
    const byUpdatedAt = second.updatedAt.localeCompare(first.updatedAt);
    if (byUpdatedAt !== 0) {
      return byUpdatedAt;
    }

    const byTitle = first.title.localeCompare(second.title, "zh-CN");
    return byTitle !== 0 ? byTitle : first.id.localeCompare(second.id);
  });
}

/**
 * 按标题执行不区分拉丁字母大小写的包含搜索。
 */
export function filterArticlesByTitle(
  articles: readonly Article[],
  search: string,
): Article[] {
  const normalizedSearch = search
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
  if (normalizedSearch === "") {
    return [...articles];
  }

  return articles.filter((article) => {
    const normalizedTitle = article.title
      .replace(/\s+/g, " ")
      .toLocaleLowerCase();
    return normalizedTitle.includes(normalizedSearch);
  });
}

/**
 * 按正文位置排列高亮，并用创建时间和 ID 处理位置相同的异常数据。
 */
export function sortHighlightsByPosition(
  highlights: readonly Highlight[],
): Highlight[] {
  return [...highlights].sort(
    (first, second) =>
      first.from - second.from ||
      first.to - second.to ||
      first.createdAt.localeCompare(second.createdAt) ||
      first.id.localeCompare(second.id),
  );
}

/**
 * 根据全局页面选择的类型筛选高亮。
 */
export function filterHighlightsByKind(
  highlights: readonly Highlight[],
  kind: HighlightKindFilter,
): Highlight[] {
  if (kind === "all") {
    return [...highlights];
  }
  return highlights.filter((highlight) => highlight.kind === kind);
}

/**
 * 按文章归集高亮；无对应文章的孤立记录不会伪装成有效分组。
 */
export function groupHighlightsByArticle(
  articles: readonly Article[],
  highlights: readonly Highlight[],
  kind: HighlightKindFilter = "all",
): ArticleHighlightGroup[] {
  const filteredHighlights = filterHighlightsByKind(highlights, kind);
  const highlightsByArticle = new Map<string, Highlight[]>();

  filteredHighlights.forEach((highlight) => {
    const group = highlightsByArticle.get(highlight.articleId) ?? [];
    group.push(highlight);
    highlightsByArticle.set(highlight.articleId, group);
  });

  return sortArticlesByUpdatedAt(articles).flatMap((article) => {
    const groupHighlights = highlightsByArticle.get(article.id);
    if (!groupHighlights || groupHighlights.length === 0) {
      return [];
    }

    return [
      {
        article,
        highlights: sortHighlightsByPosition(groupHighlights),
      },
    ];
  });
}
