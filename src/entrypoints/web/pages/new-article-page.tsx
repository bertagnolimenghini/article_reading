import {
  useMemo,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  detectArticleLanguage,
  importArticleContent,
  normalizeArticleTitle,
  normalizeSourceUrl,
  suggestArticleTitle,
} from "../../../modules/articles";
import {
  ARTICLE_SCHEMA_VERSION,
  type Article,
  type ArticleLanguage,
} from "../../../shared/domain";
import { ArticlePreview } from "../components/article-preview";
import { useStore } from "../store-context";
import styles from "./pages.module.css";

interface ImportedContent {
  contentJson: Article["contentJson"];
  plainText: string;
  sanitizedHtml: string;
}

function getEditableClipboardContent(element: HTMLDivElement) {
  const text = element.innerText || element.textContent || "";
  const container = element.cloneNode(true) as HTMLDivElement;

  Array.from(container.children).forEach((child) => {
    if (child.tagName.toLowerCase() !== "div") {
      return;
    }

    const paragraph = document.createElement("p");
    paragraph.append(...Array.from(child.childNodes));
    child.replaceWith(paragraph);
  });

  const html = container.innerHTML;
  const hasSupportedMarkup =
    /<(?:a|b|blockquote|br|div|em|h[1-6]|i|li|ol|p|strong|ul)\b/iu.test(
      html,
    );

  return {
    html: hasSupportedMarkup ? html : "",
    text,
  };
}

export function NewArticlePage() {
  const navigate = useNavigate();
  const { store, refresh } = useStore();
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [language, setLanguage] = useState<ArticleLanguage>("unknown");
  const [imported, setImported] = useState<ImportedContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const wordCount = useMemo(
    () => imported?.plainText.trim().split(/\s+/u).filter(Boolean).length ?? 0,
    [imported],
  );

  function importClipboardContent(input: { html: string; text: string }) {
    setError(null);

    try {
      const next = importArticleContent(input);
      setImported(next);
      setLanguage(detectArticleLanguage(next.plainText));

      if (!normalizeArticleTitle(title)) {
        setTitle(suggestArticleTitle(next.plainText));
      }

      // Reset scroll position to top so the user sees the start of the preview
      // and isn't confused by the sticky header covering text if they were scrolled down.
      window.scrollTo(0, 0);
    } catch (caught) {
      setImported(null);
      setError(
        caught instanceof Error ? caught.message : "无法处理粘贴的文章。",
      );
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    importClipboardContent({
      html: event.clipboardData.getData("text/html"),
      text: event.clipboardData.getData("text/plain"),
    });
  }

  function handleClipboardHistoryInput(event: FormEvent<HTMLDivElement>) {
    const inputEvent = event.nativeEvent as InputEvent;
    if (inputEvent.isComposing) {
      return;
    }

    const content = getEditableClipboardContent(event.currentTarget);
    if (!content.text.trim()) {
      return;
    }

    importClipboardContent(content);
  }

  async function handleSave() {
    if (!imported) {
      setError("请先粘贴文章正文。");
      return;
    }

    const normalizedTitle = normalizeArticleTitle(title);
    if (!normalizedTitle) {
      setError("请填写文章标题。");
      return;
    }

    let normalizedUrl: string | null;
    try {
      normalizedUrl = normalizeSourceUrl(sourceUrl);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "来源网址格式不正确。",
      );
      return;
    }

    const now = new Date().toISOString();
    const article: Article = {
      id: crypto.randomUUID(),
      title: normalizedTitle,
      sourceUrl: normalizedUrl,
      language,
      contentJson: imported.contentJson,
      plainText: imported.plainText,
      contentVersion: 1,
      schemaVersion: ARTICLE_SCHEMA_VERSION,
      createdAt: now,
      updatedAt: now,
    };

    setSaving(true);
    setError(null);
    try {
      await store.createArticle(article);
      refresh();
      navigate(`/articles/${article.id}`, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存文章失败。");
      setSaving(false);
    }
  }

  return (
    <section>
      <header className="page-heading">
        <div>
          <p className="eyebrow">新文章</p>
          <h1>粘贴一篇文章</h1>
          <p>保留阅读需要的基础排版，网页脚本、图片和复杂样式会自动移除。</p>
        </div>
        <Link className="button button--ghost" to="/articles">
          返回文章库
        </Link>
      </header>

      {error ? (
        <p className="status-message status-message--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.importLayout}>
        <aside className={`${styles.importPanel} panel`}>
          <div className="field">
            <label htmlFor="article-title">文章标题</label>
            <input
              className="input"
              id="article-title"
              maxLength={160}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="输入或确认文章标题"
              value={title}
            />
          </div>

          <div className="field">
            <label htmlFor="source-url">来源网址（可选）</label>
            <input
              className="input"
              id="source-url"
              onChange={(event) => setSourceUrl(event.target.value)}
              placeholder="https://example.com/article"
              type="url"
              value={sourceUrl}
            />
          </div>

          <div className="field">
            <label htmlFor="article-language">文章语言</label>
            <select
              className="select"
              id="article-language"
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

          <div className={styles.importHint}>
            <strong>{imported ? "已读取正文" : "等待粘贴"}</strong>
            <span>
              {imported
                ? `${imported.plainText.length.toLocaleString("zh-CN")} 字符 · 约 ${wordCount.toLocaleString("zh-CN")} 个空格分词`
                : "在右侧区域按 Ctrl + V"}
            </span>
          </div>

          <button
            className="button button--primary"
            disabled={!imported || saving}
            onClick={() => {
              void handleSave();
            }}
            type="button"
          >
            {saving ? "正在保存…" : "保存并开始阅读"}
          </button>
        </aside>

        <div className={`${styles.pasteWorkspace} panel`}>
          {!imported ? (
            <div className={styles.pasteTargetShell} key="paste-target">
              <div
                aria-label="文章粘贴区域"
                className={styles.pasteTarget}
                contentEditable
                onInput={handleClipboardHistoryInput}
                onPaste={handlePaste}
                role="textbox"
                suppressContentEditableWarning
                tabIndex={0}
              />
              <div aria-hidden="true" className={styles.pastePrompt}>
                <span className={styles.pasteGlyph}>Aa</span>
                <strong>点击这里，然后粘贴文章</strong>
                <p>
                  支持从网页复制的中文或英文正文。保存后正文会锁定，避免高亮位置失效。
                </p>
                <span>
                  电脑按 <kbd>Ctrl</kbd> + <kbd>V</kbd>；手机可长按“粘贴”或从剪贴板历史选择
                </span>
              </div>
            </div>
          ) : (
            <div className={styles.previewWrap} key="article-preview">
              <div className={styles.previewHeader}>
                <span>清洗后的文章预览</span>
                <button
                  className="button button--ghost"
                  onClick={() => {
                    setImported(null);
                    setError(null);
                    window.scrollTo(0, 0);
                  }}
                  type="button"
                >
                  重新粘贴
                </button>
              </div>
              <div className={styles.previewBody}>
                <ArticlePreview content={imported.contentJson} />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
