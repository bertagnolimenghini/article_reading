import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { printCurrentDocument } from "../../../integrations/printing/document-printer";
import { createReadingCopy } from "../../../modules/exports";
import { HIGHLIGHT_KIND_LABELS } from "../../../shared/constants";
import type { Article } from "../../../shared/domain";
import { ReadingCopyArticle } from "../components/reading-copy-article";
import { useArticle, useArticleHighlights } from "../data-hooks";
import styles from "./reading-copy.module.css";

function createDocumentName(title: string) {
  const safeTitle = title.replace(/[\\/:*?"<>|]/gu, "-").trim();
  return `${safeTitle || "article-reading"}-阅读副本`;
}

function getNodeText(node: Article["contentJson"]): string {
  if (typeof node.text === "string") {
    return node.text;
  }

  return (node.content ?? []).map(getNodeText).join("");
}

export function contentStartsWithArticleTitle(article: Article): boolean {
  const firstContentNode = article.contentJson.content?.find((node) =>
    Boolean(getNodeText(node).trim()),
  );
  if (firstContentNode?.type !== "heading") {
    return false;
  }

  const normalize = (value: string) => value.replace(/\s+/gu, " ").trim();
  return normalize(getNodeText(firstContentNode)) === normalize(article.title);
}

export function ReadingCopyPage() {
  const { articleId } = useParams();
  const articleState = useArticle(articleId);
  const highlightState = useArticleHighlights(articleId);
  const [exportedAt] = useState(() => new Date().toISOString());
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.add("export-preview-active");
    return () => {
      document.body.classList.remove("export-preview-active");
    };
  }, []);

  const copyResult = useMemo(() => {
    if (!articleState.data || highlightState.loading) {
      return null;
    }

    try {
      return {
        copy: createReadingCopy(
          articleState.data,
          highlightState.data,
          exportedAt,
        ),
        error: null,
      };
    } catch {
      return {
        copy: null,
        error: "文章结构无法安全转换为 PDF 阅读副本。",
      };
    }
  }, [articleState.data, exportedAt, highlightState.data, highlightState.loading]);

  async function handlePrint() {
    if (!copyResult?.copy) {
      return;
    }

    setPrinting(true);
    setPrintError(null);
    try {
      await printCurrentDocument(createDocumentName(copyResult.copy.article.title));
    } catch (caught) {
      setPrintError(
        caught instanceof Error ? caught.message : "无法打开 PDF 保存界面。",
      );
    } finally {
      setPrinting(false);
    }
  }

  if (articleState.loading || highlightState.loading) {
    return <p className="status-message">正在生成阅读副本预览…</p>;
  }

  if (articleState.error || highlightState.error || copyResult?.error) {
    return (
      <p className="status-message status-message--error">
        {articleState.error ?? highlightState.error ?? copyResult?.error}
      </p>
    );
  }

  const copy = copyResult?.copy;
  if (!copy) {
    return (
      <section className="empty-state">
        <p className="eyebrow">文章不存在</p>
        <h1>无法生成阅读副本</h1>
        <Link className="button button--primary" to="/articles">
          返回文章库
        </Link>
      </section>
    );
  }

  const { article, numberedHighlights, invalidHighlights } = copy;

  return (
    <section className={styles.previewPage}>
      <nav aria-label="PDF 阅读副本操作" className={styles.toolbar} data-print-exclude>
        <div>
          <Link className={styles.backLink} to={`/articles/${article.id}`}>
            ← 返回文章
          </Link>
          <p>
            预览包含 {numberedHighlights.length + invalidHighlights.length} 条高亮和 {copy.noteCount} 条有内容的批注。
          </p>
        </div>
        <button
          className="button button--primary"
          disabled={printing}
          onClick={() => {
            void handlePrint();
          }}
          type="button"
        >
          {printing ? "正在打开…" : "打印或保存 PDF"}
        </button>
      </nav>

      {printError ? (
        <p className="status-message status-message--error" data-print-exclude role="alert">
          {printError}
        </p>
      ) : null}

      <article className={styles.sheet} data-reading-copy-document>
        <section aria-label="文章正文" className={styles.articleSection}>
          {contentStartsWithArticleTitle(article) ? null : (
            <h1 className={styles.articleTitle}>{article.title}</h1>
          )}
          <ReadingCopyArticle
            article={article}
            numberedHighlights={numberedHighlights}
          />
        </section>

        <section aria-label="批注内容" className={styles.notesSection}>
          {numberedHighlights.length === 0 ? (
            <p className={styles.emptyNotes}>本文没有可定位的高亮。</p>
          ) : (
            <ol className={styles.notesList}>
              {numberedHighlights.map(({ highlight, number }) => (
                <li id={`reading-copy-note-${number}`} key={highlight.id}>
                  <div className={styles.noteTopline}>
                    <span className={styles.noteNumber}>{number}</span>
                    <span className={`${styles.kindBadge} ${styles[`kind_${highlight.kind}`]}`}>
                      {HIGHLIGHT_KIND_LABELS[highlight.kind]}
                    </span>
                  </div>
                  <blockquote>{highlight.selectedText}</blockquote>
                  <p className={styles.noteText}>
                    {highlight.note?.trim() || "未添加批注"}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {invalidHighlights.length > 0 ? (
          <section aria-labelledby="reading-copy-invalid" className={styles.invalidSection}>
            <header className={styles.sectionHeader}>
              <p>UNPLACED NOTES</p>
              <h2 id="reading-copy-invalid">无法定位的高亮与批注</h2>
              <span>这些记录不会附着到猜测位置，但批注内容仍完整保留。</span>
            </header>
            <ul className={styles.invalidList}>
              {invalidHighlights.map(({ highlight, reason }) => (
                <li key={highlight.id}>
                  <strong>{highlight.selectedText}</strong>
                  <span>{reason}</span>
                  <p>{highlight.note?.trim() || "未添加批注"}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </section>
  );
}
