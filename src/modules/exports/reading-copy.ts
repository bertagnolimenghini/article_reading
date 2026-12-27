import { getSchema } from "@tiptap/core";

import { validateHighlightAnchor } from "../highlights";
import type { Article, Highlight } from "../../shared/domain";
import { createArticleExtensions } from "../../shared/tiptap";

const ARTICLE_DOCUMENT_SCHEMA = getSchema(createArticleExtensions());

export interface NumberedReadingCopyHighlight {
  highlight: Highlight;
  number: number;
}

export interface InvalidReadingCopyHighlight {
  highlight: Highlight;
  reason: string;
}

export interface ReadingCopy {
  article: Article;
  exportedAt: string;
  invalidHighlights: InvalidReadingCopyHighlight[];
  noteCount: number;
  numberedHighlights: NumberedReadingCopyHighlight[];
}

/**
 * 构建供 PDF/打印视图使用的稳定阅读副本。
 *
 * 只有仍能精确锚定原文的高亮会获得正文编号；失效记录保留在文末，
 * 防止导出时把它们错误地附着到相同文字的其他位置。
 */
export function createReadingCopy(
  article: Article,
  highlights: Highlight[],
  exportedAt: string,
): ReadingCopy {
  const document = ARTICLE_DOCUMENT_SCHEMA.nodeFromJSON(article.contentJson);
  const sortedHighlights = highlights
    .filter((highlight) => highlight.articleId === article.id)
    .sort(
      (left, right) =>
        left.from - right.from || left.createdAt.localeCompare(right.createdAt),
    );

  const numberedHighlights: NumberedReadingCopyHighlight[] = [];
  const invalidHighlights: InvalidReadingCopyHighlight[] = [];

  for (const highlight of sortedHighlights) {
    const validation = validateHighlightAnchor(
      document,
      article.contentVersion,
      highlight,
    );
    if (validation.valid) {
      numberedHighlights.push({
        highlight,
        number: numberedHighlights.length + 1,
      });
      continue;
    }

    invalidHighlights.push({
      highlight,
      reason: validation.message,
    });
  }

  return {
    article,
    exportedAt,
    invalidHighlights,
    noteCount: sortedHighlights.filter(
      (highlight) => Boolean(highlight.note?.trim()),
    ).length,
    numberedHighlights,
  };
}
