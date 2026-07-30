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
          <p className="eyebrow">个人阅读库</p>
          <h1>文章库</h1>
          <p>把值得精读的文章留在本机，让每一次划线自动成为可回看的材料。</p>
        </div>
        <Link className="button button--primary" to="/articles/new">
          新建文章
        </Link>
      </header>

      <div className={styles.libraryToolbar}>
        <label className={styles.searchField}>
          <span className="field-label">按标题搜索</span>
          <input
            className="input"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="输入文章标题…"
            type="search"
            value={search}
          />
        </label>
        <div className={styles.libraryStats} aria-live="polite">
          <strong>{articles.data.length}</strong>
          <span>篇文章</span>
          <strong>{highlights.data.length}</strong>
          <span>条高亮</span>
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
          <p className="eyebrow">{search ? "无搜索结果" : "从这里开始"}</p>
          <h2>{search ? "没有匹配的文章" : "从第一篇文章开始"}</h2>
          <p>
            {search
              ? "换一个更短的标题关键词试试。"
              : "复制网页中的中文或英文文章，粘贴后即可保存、阅读和高亮。"}
          </p>
          {!search ? (
            <Link className="button button--primary" to="/articles/new">
              粘贴第一篇文章
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className={styles.articleGrid}>
        {articles.data.map((article) => {
          const hostname = sourceHostname(article.sourceUrl);

          return (
            <article className={styles.articleCard} key={article.id}>
              <div className={styles.cardTopline}>
                <span className={styles.languageBadge}>
                  {ARTICLE_LANGUAGE_LABELS[article.language]}
                </span>
                <span>{formatLocalDate(article.updatedAt)}</span>
              </div>
              <Link className={styles.articleTitle} to={`/articles/${article.id}`}>
                {article.title}
              </Link>
              <p className={styles.articleExcerpt}>
                {summarizeText(article.plainText)}
              </p>
              <footer className={styles.cardFooter}>
                <span>
                  {highlightCounts.get(article.id) ?? 0} 条高亮
                  {hostname ? ` · ${hostname}` : ""}
                </span>
                <div className={styles.cardActions}>
                  <Link
                    className="button button--secondary"
                    to={`/articles/${article.id}`}
                  >
                    继续阅读
                  </Link>
                  <button
                    aria-label={`删除《${article.title}》`}
                    className="button button--ghost"
                    onClick={() => {
                      void handleDelete(article.id, article.title);
                    }}
                    type="button"
                  >
                    删除
                  </button>
                </div>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
