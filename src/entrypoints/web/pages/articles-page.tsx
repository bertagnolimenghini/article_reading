import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ARTICLE_LANGUAGE_LABELS } from "../../../shared/constants";
import { formatLocalDate, sourceHostname, summarizeText } from "../../../shared/format";
import { useAllHighlights, useArticles } from "../data-hooks";
import { useStore } from "../store-context";
import styles from "./pages.module.css";

export function ArticlesPage() {
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const articles = useArticles(search);
  const highlights = useAllHighlights();
  const { store, refresh } = useStore();
  const highlightCounts = useMemo(() => {
    const counts = new Map<string, number>();
    highlights.data.forEach((highlight) => {
      counts.set(
        highlight.articleId,
        (counts.get(highlight.articleId) ?? 0) + 1,
      );
    });
    return counts;
  }, [highlights.data]);

  async function handleDelete(articleId: string, title: string) {
    const confirmed = window.confirm(
      `确定删除《${title}》吗？文章及其全部高亮会永久删除。`,
    );

    if (!confirmed) {
      return;
    }

    setActionError(null);
    try {
      await store.deleteArticle(articleId);
      refresh();
    } catch (caught) {
      setActionError(
        caught instanceof Error ? caught.message : "删除文章失败。",
      );
    }
  }

  return (
    <section>
      <header className="page-heading">
        <div>
          <h1>文章库</h1>
        </div>
        <Link className="button button--primary" to="/articles/new">
          新建文章
        </Link>
      </header>

      <div className={styles.libraryToolbar}>
        <input
          aria-label="按标题搜索"
          className={`input ${styles.searchInput}`}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="搜索文章标题…"
          type="search"
          value={search}
        />
        <div className={styles.libraryStats} aria-live="polite">
          <span>{articles.data.length} 篇文章</span>
          <span>·</span>
          <span>{highlights.data.length} 条高亮</span>
        </div>
      </div>

      {articles.error ? (
        <p className="status-message status-message--error">{articles.error}</p>
      ) : null}
      {actionError ? (
        <p className="status-message status-message--error" role="alert">
          {actionError}
        </p>
      ) : null}
      {articles.loading ? (
        <p className="status-message">正在读取本地文章…</p>
      ) : null}

      {!articles.loading && articles.data.length === 0 ? (
        <div className="empty-state">
          <h2>{search ? "没有匹配的文章" : "从第一篇文章开始"}</h2>
          <p>
            {search
              ? "换一个关键词试试。"
              : "粘贴文章、直接输入或导入视频链接即可开始阅读。"}
          </p>
          {!search ? (
            <Link className="button button--primary" to="/articles/new">
              新建文章
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className={styles.articleGrid}>
        {articles.data.map((article) => {
          const hostname = sourceHostname(article.sourceUrl);

          return (
            <article className={styles.articleCard} key={article.id}>
              <Link className={styles.articleTitle} to={`/articles/${article.id}`}>
                {article.title}
              </Link>
              <p className={styles.articleExcerpt}>
                {summarizeText(article.plainText, 120)}
              </p>
              <footer className={styles.cardFooter}>
                <span className={styles.cardMeta}>
                  {ARTICLE_LANGUAGE_LABELS[article.language]} · {formatLocalDate(article.updatedAt)} ·{" "}
                  {highlightCounts.get(article.id) ?? 0} 高亮
                  {hostname ? ` · ${hostname}` : ""}
                </span>
                <button
                  aria-label={`删除《${article.title}》`}
                  className={styles.cardDeleteBtn}
                  onClick={() => {
                    void handleDelete(article.id, article.title);
                  }}
                  type="button"
                >
                  删除
                </button>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
