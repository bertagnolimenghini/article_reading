import { getSchema } from "@tiptap/core";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  HIGHLIGHT_KIND_LABELS,
  HIGHLIGHT_KIND_ORDER,
} from "../../../shared/constants";
import type {
  Article,
  ArticleLanguage,
  HighlightKind,
} from "../../../shared/domain";
import { formatLocalDate, sourceHostname } from "../../../shared/format";
import {
  normalizeArticleTitle,
  normalizeSourceUrl,
} from "../../../modules/articles";
import { validateHighlightAnchor } from "../../../modules/highlights";
import {
  HighlightedArticle,
  type CreateHighlightRequest,
} from "../components/highlighted-article";
import { HighlightNoteEditor } from "../components/highlight-note-editor";
import { createArticleExtensions } from "../../../shared/tiptap";
import { useArticle, useArticleHighlights } from "../data-hooks";
import { useStore } from "../store-context";
import styles from "./reader.module.css";

const ARTICLE_DOCUMENT_SCHEMA = getSchema(createArticleExtensions());

interface MetadataEditorProps {
  article: Article;
  onCancel: () => void;
  onSave: (
    title: string,
    sourceUrl: string | null,
    language: ArticleLanguage,
  ) => Promise<void>;
}

function MetadataEditor({ article, onCancel, onSave }: MetadataEditorProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const [title, setTitle] = useState(article.title);
  const [sourceUrl, setSourceUrl] = useState(article.sourceUrl ?? "");
  const [language, setLanguage] = useState(article.language);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onCancel]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const normalizedTitle = normalizeArticleTitle(title);
    if (!normalizedTitle) {
      setError("文章标题不能为空。");
      return;
    }

    try {
      const normalizedUrl = normalizeSourceUrl(sourceUrl);
      setSaving(true);
      await onSave(normalizedTitle, normalizedUrl, language);
    } catch (caught) {
      setSaving(false);
      setError(
        caught instanceof Error ? caught.message : "更新文章信息失败。",
      );
    }
  }

  return (
    <div className={styles.dialogBackdrop} role="presentation">
      <section
        aria-labelledby="metadata-title"
        aria-modal="true"
        className={styles.dialog}
        ref={dialogRef}
        role="dialog"
      >
        <header>
          <p className="eyebrow">文章信息</p>
          <h2 id="metadata-title">编辑文章信息</h2>
          <p>正文已经锁定，只能修改标题、来源和语言。</p>
        </header>
        <form className={styles.metadataForm} onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="edit-title">文章标题</label>
            <input
              autoFocus
              className="input"
              id="edit-title"
              maxLength={160}
              onChange={(event) => setTitle(event.target.value)}
              value={title}
            />
          </div>
          <div className="field">
            <label htmlFor="edit-source">来源网址（可选）</label>
            <input
              className="input"
              id="edit-source"
              onChange={(event) => setSourceUrl(event.target.value)}
              type="url"
              value={sourceUrl}
            />
          </div>
          <div className="field">
            <label htmlFor="edit-language">文章语言</label>
            <select
              className="select"
              id="edit-language"
              onChange={(event) =>
                setLanguage(event.target.value as ArticleLanguage)
              }
              value={language}
            >
              <option value="zh">中文</option>
              <option value="en">英文</option>
              <option value="mixed">中英混合</option>
              <option value="unknown">未知</option>
            </select>
          </div>
          {error ? (
            <p className="status-message status-message--error" role="alert">
              {error}
            </p>
          ) : null}
          <footer className={styles.dialogActions}>
            <button
              className="button button--ghost"
              disabled={saving}
              onClick={onCancel}
              type="button"
            >
              取消
            </button>
            <button
              className="button button--primary"
              disabled={saving}
              type="submit"
            >
              {saving ? "正在保存…" : "保存信息"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export function ArticleReaderPage() {
  const { articleId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const articleState = useArticle(articleId);
  const highlightState = useArticleHighlights(articleId);
  const storeContext = useStore();
  const { store, refresh } = storeContext;
  const [editingMetadata, setEditingMetadata] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [targetHighlightId, setTargetHighlightId] = useState<string | null>(
    searchParams.get("highlight"),
  );
  const editMetadataButtonRef = useRef<HTMLButtonElement>(null);
  const closeMetadataEditor = useCallback(() => {
    setEditingMetadata(false);
    window.requestAnimationFrame(() => {
      editMetadataButtonRef.current?.focus();
    });
  }, []);

  const sortedHighlights = useMemo(
    () => [...highlightState.data].sort((left, right) => left.from - right.from),
    [highlightState.data],
  );
  const articleDocument = useMemo(() => {
    if (!articleState.data) {
      return null;
    }

    try {
      return ARTICLE_DOCUMENT_SCHEMA.nodeFromJSON(
        articleState.data.contentJson,
      );
    } catch {
      return null;
    }
  }, [articleState.data]);
  const anchorValidationById = useMemo(() => {
    const validations = new Map<
      string,
      ReturnType<typeof validateHighlightAnchor>
    >();
    const article = articleState.data;
    if (!article || !articleDocument) {
      return validations;
    }

    sortedHighlights.forEach((highlight) => {
      validations.set(
        highlight.id,
        validateHighlightAnchor(
          articleDocument,
          article.contentVersion,
          highlight,
        ),
      );
    });
    return validations;
  }, [articleDocument, articleState.data, sortedHighlights]);

  useEffect(() => {
    setTargetHighlightId(searchParams.get("highlight"));
  }, [searchParams]);

  const showInteractionError = useCallback((nextMessage: string) => {
    setMessage(nextMessage);
  }, []);

  async function handleCreate(request: CreateHighlightRequest) {
    const article = articleState.data;
    if (!article) {
      return;
    }

    const now = new Date().toISOString();
    await store.createHighlight({
      id: crypto.randomUUID(),
      articleId: article.id,
      kind: request.kind,
      from: request.from,
      to: request.to,
      selectedText: request.selectedText,
      prefixText: request.prefixText,
      suffixText: request.suffixText,
      articleContentVersion: article.contentVersion,
      createdAt: now,
      updatedAt: now,
    });
    setMessage(null);
    refresh();
  }

  async function handleUpdateKind(
    highlightId: string,
    kind: HighlightKind,
  ) {
    await store.updateHighlightKind(highlightId, kind);
    setMessage(null);
    refresh();
  }

  async function handleDeleteHighlight(highlightId: string) {
    await store.deleteHighlight(highlightId);
    if (targetHighlightId === highlightId) {
      setTargetHighlightId(null);
      setSearchParams({}, { replace: true });
    }
    setMessage(null);
    refresh();
  }

  async function handleUpdateMetadata(
    title: string,
    sourceUrl: string | null,
    language: ArticleLanguage,
  ) {
    if (!articleId) {
      return;
    }

    await store.updateArticleMetadata(articleId, {
      title,
      sourceUrl,
      language,
    });
    closeMetadataEditor();
    refresh();
  }

  async function handleDeleteArticle() {
    const article = articleState.data;
    if (!article) {
      return;
    }

    if (
      !window.confirm(
        `确定删除《${article.title}》吗？文章及其全部高亮会永久删除。`,
      )
    ) {
      return;
    }

    try {
      await store.deleteArticle(article.id);
      refresh();
      navigate("/articles", { replace: true });
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "删除文章失败。",
      );
    }
  }

  async function handleSidebarUpdateKind(
    highlightId: string,
    kind: HighlightKind,
  ) {
    try {
      await handleUpdateKind(highlightId, kind);
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "修改高亮类型失败。",
      );
    }
  }

  async function handleSidebarUpdateNote(
    highlightId: string,
    note: string,
  ) {
    try {
      await store.updateHighlightNote(highlightId, note);
      refresh();
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "修改批注失败。",
      );
    }
  }

  async function handleSidebarDelete(highlightId: string) {
    try {
      await handleDeleteHighlight(highlightId);
    } catch (caught) {
      setMessage(
        caught instanceof Error ? caught.message : "删除高亮失败。",
      );
    }
  }

  async function handleSidebarTranslate(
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
      // Re-throw to let the editor show the alert
      throw caught;
    }
  }

  function locateHighlight(highlightId: string) {
    const validation = anchorValidationById.get(highlightId);
    if (!validation?.valid) {
      setMessage(
        `该高亮已失效：${
          validation && !validation.valid
            ? validation.message
            : "无法读取文章锚点"
        }，已停止定位。`,
      );
      return;
    }

    setMessage(null);
    setTargetHighlightId(null);
    setSearchParams({ highlight: highlightId }, { replace: true });
    window.requestAnimationFrame(() => setTargetHighlightId(highlightId));
  }

  if (articleState.loading && !articleState.data) {
    return <p className="status-message">正在读取文章…</p>;
  }

  if (articleState.error) {
    return (
      <p className="status-message status-message--error">
        {articleState.error}
      </p>
    );
  }

  const article = articleState.data;
  if (!article) {
    return (
      <section className="empty-state">
        <p className="eyebrow">文章不存在</p>
        <h1>这篇文章不存在</h1>
        <p>它可能已经被删除，或者当前地址不完整。</p>
        <Link className="button button--primary" to="/articles">
          返回文章库
        </Link>
      </section>
    );
  }

  const hostname = sourceHostname(article.sourceUrl);

  return (
    <>
      <div className={styles.readerHeader}>
        <div>
          <Link className={styles.backLink} to="/articles">
            ← 返回文章库
          </Link>
          <h1>{article.title}</h1>
          <div className={styles.articleMeta}>
            <span>{formatLocalDate(article.updatedAt)}</span>
            <span>{article.plainText.length.toLocaleString("zh-CN")} 字符</span>
            <span>{sortedHighlights.length} 条高亮</span>
            {article.sourceUrl && hostname ? (
              <a
                href={article.sourceUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                来源：{hostname}
              </a>
            ) : null}
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link
            className="button button--secondary"
            to={`/articles/${article.id}/export`}
          >
            导出 PDF
          </Link>
          <button
            className="button button--secondary"
            onClick={() => setEditingMetadata(true)}
            ref={editMetadataButtonRef}
            type="button"
          >
            编辑信息
          </button>
          <button
            className="button button--danger"
            onClick={() => {
              void handleDeleteArticle();
            }}
            type="button"
          >
            删除文章
          </button>
        </div>
      </div>

      {message ? (
        <div className={styles.readerNotice} role="status">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} type="button">
            关闭
          </button>
        </div>
      ) : null}

      <div className={styles.readerLayout}>
        <article className={styles.articleSurface}>
          <HighlightedArticle
            articleContentVersion={article.contentVersion}
            articleId={article.id}
            content={article.contentJson}
            highlights={sortedHighlights}
            highlightsReady={!highlightState.loading}
            language={article.language}
            onCreate={handleCreate}
            onDelete={handleDeleteHighlight}
            onInteractionError={showInteractionError}
            onUpdateKind={handleUpdateKind}
            targetHighlightId={targetHighlightId}
          />
        </article>

        <aside className={styles.highlightSidebar}>
          <header>
            <div>
              <p className="eyebrow">高亮</p>
              <h2>本篇高亮</h2>
            </div>
            <Link to="/highlights">查看全部</Link>
          </header>
          <p className={styles.sidebarHelp}>
            选择正文中的文字后，用浮动菜单确认类型。列表中可以定位、改类型或删除。
          </p>
          {highlightState.loading ? (
            <p className="status-message">正在读取本篇高亮…</p>
          ) : null}
          {highlightState.error ? (
            <p className="status-message status-message--error">
              {highlightState.error}
            </p>
          ) : null}
          {!highlightState.loading &&
          !highlightState.error &&
          sortedHighlights.length === 0 ? (
            <div className={styles.emptyHighlights}>
              <strong>还没有高亮</strong>
              <span>从正文中选择一个单词、句子或片段。</span>
            </div>
          ) : null}
          {!highlightState.loading && sortedHighlights.length > 0 ? (
            <ol className={styles.highlightList}>
              {sortedHighlights.map((highlight) => {
                const validation = anchorValidationById.get(highlight.id);
                const isValid = validation?.valid === true;

                return (
                  <li key={highlight.id}>
                    <div
                      className={`${styles.highlightCard} ${
                        isValid ? "" : styles.highlightCardInvalid
                      }`}
                    >
                      <div className={styles.highlightCardTopline}>
                        <span
                          className={`${styles.kindBadge} ${styles[`kind_${highlight.kind}`]}`}
                        >
                          {HIGHLIGHT_KIND_LABELS[highlight.kind]}
                        </span>
                        {!isValid ? (
                          <span className={styles.invalidBadge}>已失效</span>
                        ) : null}
                      </div>
                      <button
                        aria-label={
                          isValid
                            ? `定位高亮：${highlight.selectedText}`
                            : `高亮已失效：${highlight.selectedText}`
                        }
                        className={styles.highlightLocate}
                        disabled={!isValid}
                        onClick={() => locateHighlight(highlight.id)}
                        type="button"
                      >
                        <strong>{highlight.selectedText}</strong>
                        <small>
                          {highlight.prefixText}
                          <mark>{highlight.selectedText}</mark>
                          {highlight.suffixText}
                        </small>
                      </button>
                      {!isValid ? (
                        <p className={styles.invalidReason}>
                          {validation && !validation.valid
                            ? validation.message
                            : "无法读取文章锚点"}
                        </p>
                      ) : null}
                      
                      <HighlightNoteEditor 
                        initialNote={highlight.note}
                        onSave={(note) => handleSidebarUpdateNote(highlight.id, note)}
                        onTranslate={() =>
                          handleSidebarTranslate(
                            highlight.prefixText,
                            highlight.selectedText,
                            highlight.suffixText,
                          )
                        }
                        disabled={!isValid}
                      />

                      <div className={styles.highlightCardActions}>
                        <div className={styles.kindSelectorWrapper}>
                          <span className={styles.kindSelectorLabel}>分类</span>
                          <div
                            aria-label={`修改“${highlight.selectedText}”的分类`}
                            className={styles.kindSelector}
                            role="group"
                          >
                            {HIGHLIGHT_KIND_ORDER.map((kind) => (
                              <button
                                aria-pressed={highlight.kind === kind}
                                className={
                                  highlight.kind === kind
                                    ? `${styles.kindOption} ${styles[`kindOptionActive_${kind}`]}`
                                    : styles.kindOption
                                }
                                key={kind}
                                onClick={() => {
                                  if (highlight.kind !== kind) {
                                    void handleSidebarUpdateKind(
                                      highlight.id,
                                      kind,
                                    );
                                  }
                                }}
                                type="button"
                              >
                                {HIGHLIGHT_KIND_LABELS[kind]}
                              </button>
                            ))}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            void handleSidebarDelete(highlight.id);
                          }}
                          type="button"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </aside>
      </div>

      {editingMetadata ? (
        <MetadataEditor
          article={article}
          onCancel={closeMetadataEditor}
          onSave={handleUpdateMetadata}
        />
      ) : null}
    </>
  );
}
