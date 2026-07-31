import { getSchema } from "@tiptap/core";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { validateHighlightAnchor } from "../../../modules/highlights";
import {
  HIGHLIGHT_KIND_LABELS,
  HIGHLIGHT_KIND_ORDER,
} from "../../../shared/constants";
import type { HighlightKind } from "../../../shared/domain";
import { formatLocalDate } from "../../../shared/format";
import { createArticleExtensions } from "../../../shared/tiptap";
import { useAllHighlights, useArticles } from "../data-hooks";
import { useStore } from "../store-context";
import { HighlightNoteEditor } from "../components/highlight-note-editor";
import styles from "./highlights.module.css";

type HighlightFilter = "all" | HighlightKind;

const ARTICLE_DOCUMENT_SCHEMA = getSchema(createArticleExtensions());

export function HighlightsPage() {
  const [filter, setFilter] = useState<HighlightFilter>("all");
  const articles = useArticles();
  const highlights = useAllHighlights();
  const storeContext = useStore();
  const { store, refresh } = storeContext;
  const [message, setMessage] = useState<string | null>(null);

  async function handleUpdateNote(highlightId: string, note: string) {
    try {
      await store.updateHighlightNote(highlightId, note);
      refresh();
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "修改批注失败。",
      );
    }
  }

  async function handleGlobalTranslate(
    prefixText: string,
    selectedText: string,
    suffixText: string,
  ) {
    try {
      return await storeContext.translator.translate(
        prefixText,
        selectedText,
        suffixText,
      );
    } catch (caught) {
      throw caught;
    }
  }

  const groups = useMemo(() => {
    const articleMap = new Map(
      articles.data.map((article) => [article.id, article]),
    );
    const filtered = highlights.data.filter(
      (highlight) => filter === "all" || highlight.kind === filter,
    );
    const grouped = new Map<string, typeof filtered>();

    filtered.forEach((highlight) => {
      const group = grouped.get(highlight.articleId) ?? [];
      group.push(highlight);
      grouped.set(highlight.articleId, group);
    });

    return Array.from(grouped.entries())
      .map(([articleId, items]) => ({
        article: articleMap.get(articleId),
        highlights: [...items].sort((left, right) => left.from - right.from),
      }))
      .filter(
        (
          group,
        ): group is {
          article: NonNullable<typeof group.article>;
          highlights: typeof group.highlights;
        } => Boolean(group.article),
      )
      .sort(
        (left, right) =>
          new Date(right.article.updatedAt).getTime() -
          new Date(left.article.updatedAt).getTime(),
      );
  }, [articles.data, filter, highlights.data]);

  const loading = articles.loading || highlights.loading;
  const error = articles.error ?? highlights.error;
  const anchorValidationById = useMemo(() => {
    const validations = new Map<
      string,
      ReturnType<typeof validateHighlightAnchor>
    >();
    const documentByArticleId = new Map<
      string,
      ReturnType<typeof ARTICLE_DOCUMENT_SCHEMA.nodeFromJSON> | null
    >();

    articles.data.forEach((article) => {
      try {
        documentByArticleId.set(
          article.id,
          ARTICLE_DOCUMENT_SCHEMA.nodeFromJSON(article.contentJson),
        );
      } catch {
        documentByArticleId.set(article.id, null);
      }
    });

    highlights.data.forEach((highlight) => {
      const article = articles.data.find(
        (candidate) => candidate.id === highlight.articleId,
      );
      const document = documentByArticleId.get(highlight.articleId);
      if (article && document) {
        validations.set(
          highlight.id,
          validateHighlightAnchor(
            document,
            article.contentVersion,
            highlight,
          ),
        );
      }
    });

    return validations;
  }, [articles.data, highlights.data]);

  return (
    <section>
      <header className="page-heading">
        <div>
          <h1>高亮总览</h1>
        </div>
        <Link className="button button--secondary" to="/articles">
          返回文章库
        </Link>
      </header>

      <div aria-label="高亮类型筛选" className={styles.filterBar}>
        <button
          aria-pressed={filter === "all"}
          className={filter === "all" ? styles.activeFilter : styles.filter}
          onClick={() => setFilter("all")}
          type="button"
        >
          全部
          <span>{highlights.data.length}</span>
        </button>
        {HIGHLIGHT_KIND_ORDER.map((kind) => (
          <button
            aria-pressed={filter === kind}
            className={
              filter === kind ? styles.activeFilter : styles.filter
            }
            key={kind}
            onClick={() => setFilter(kind)}
            type="button"
          >
            {HIGHLIGHT_KIND_LABELS[kind]}
            <span>
              {
                highlights.data.filter(
                  (highlight) => highlight.kind === kind,
                ).length
              }
            </span>
          </button>
        ))}
      </div>

      {error ? (
        <p className="status-message status-message--error">{error}</p>
      ) : null}
      {message ? (
        <p className="status-message status-message--error">{message}</p>
      ) : null}
      {loading ? <p className="status-message">正在整理高亮…</p> : null}

      {!loading && groups.length === 0 ? (
        <div className="empty-state">
          <p className="eyebrow">暂无高亮</p>
          <h2>{filter === "all" ? "还没有高亮" : "这个分类暂时为空"}</h2>
          <p>
            {filter === "all"
              ? "打开一篇文章，选择文字并确认高亮类型。"
              : "切换到其他分类，或者继续阅读并增加新的高亮。"}
          </p>
          <Link className="button button--primary" to="/articles">
            选择文章
          </Link>
        </div>
      ) : null}

      <div className={styles.groupList}>
        {groups.map(({ article, highlights: articleHighlights }) => (
          <article className={styles.group} key={article.id}>
            <header>
              <div>
                <p>{formatLocalDate(article.updatedAt)}</p>
                <h2>
                  <Link to={`/articles/${article.id}`}>{article.title}</Link>
                </h2>
              </div>
              <span>{articleHighlights.length} 条</span>
            </header>
            <ol>
              {articleHighlights.map((highlight) => {
                const validation = anchorValidationById.get(highlight.id);
                const isValid = validation?.valid === true;
                const content = (
                  <>
                    <span
                      className={`${styles.kindBadge} ${styles[`kind_${highlight.kind}`]}`}
                    >
                      {HIGHLIGHT_KIND_LABELS[highlight.kind]}
                    </span>
                    <div>
                      <strong>{highlight.selectedText}</strong>
                      {!isValid ? (
                        <span className={styles.invalidBadge}>已失效</span>
                      ) : null}
                      <p>
                        {highlight.prefixText}
                        <mark>{highlight.selectedText}</mark>
                        {highlight.suffixText}
                      </p>
                      {!isValid ? (
                        <small className={styles.invalidReason}>
                          {validation && !validation.valid
                            ? validation.message
                            : "无法读取文章锚点"}
                        </small>
                      ) : null}
                    </div>
                    <span className={styles.locateHint}>
                      {isValid ? "查看原文 →" : "打开文章 →"}
                    </span>
                  </>
                );

                return (
                  <li key={highlight.id}>
                    <div className={`${styles.highlightRow} ${isValid ? "" : styles.invalidRow}`}>
                      <span className={`${styles.kindBadge} ${styles[`kind_${highlight.kind}`]}`}>
                        {HIGHLIGHT_KIND_LABELS[highlight.kind]}
                      </span>
                      <div>
                        <strong>{highlight.selectedText}</strong>
                        {!isValid ? (
                          <span className={styles.invalidBadge}>已失效</span>
                        ) : null}
                        <p>
                          {highlight.prefixText}
                          <mark>{highlight.selectedText}</mark>
                          {highlight.suffixText}
                        </p>
                        {!isValid ? (
                          <small className={styles.invalidReason}>
                            {validation && !validation.valid
                              ? validation.message
                              : "无法读取文章锚点"}
                          </small>
                        ) : null}
                        
                        <HighlightNoteEditor 
                          initialNote={highlight.note}
                          onSave={(note) => handleUpdateNote(highlight.id, note)}
                          onTranslate={() =>
                            handleGlobalTranslate(
                              highlight.prefixText,
                              highlight.selectedText,
                              highlight.suffixText,
                            )
                          }
                          disabled={!isValid}
                        />
                      </div>
                      
                      <Link 
                        className={styles.locateHint}
                        to={`/articles/${article.id}${isValid ? `?highlight=${encodeURIComponent(highlight.id)}` : ""}`}
                        aria-label={isValid ? undefined : `打开含失效高亮的文章：${article.title}`}
                      >
                        {isValid ? "查看原文 →" : "打开文章 →"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ol>
          </article>
        ))}
      </div>
    </section>
  );
}
