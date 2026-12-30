import {
  useMemo,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router-dom";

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
import {
  importVideoTranscript,
  parseVideoSourceUrl,
  UNSUPPORTED_VIDEO_URL_MESSAGE,
  type TranscriptImportProgress,
  type TranscriptImportResult,
} from "../../../modules/transcripts";
import { ArticlePreview } from "../components/article-preview";
import { useStore } from "../store-context";
import styles from "./pages.module.css";

const MAX_VISIBLE_CORRECTIONS = 120;

const PROVIDER_LABELS: Readonly<Record<TranscriptImportResult["provider"], string>> = {
  ted: "TED",
  youtube: "YouTube",
  vimeo: "Vimeo",
};

function describeTranscriptProgress(progress: TranscriptImportProgress): string {
  if (progress.stage === "fetching") {
    return "正在获取视频页面…";
  }
  if (progress.stage === "cleaning") {
    return "正在整理文稿…";
  }
  return `正在 AI 校对（${Math.min(progress.done + 1, progress.total)}/${progress.total}）…`;
}

function transcriptLanguage(
  languageCode: string | null,
  plainText: string,
): ArticleLanguage {
  if (languageCode === "en" || languageCode?.startsWith("en-")) {
    return "en";
  }
  if (languageCode === "zh" || languageCode?.startsWith("zh-")) {
    return "zh";
  }
  return detectArticleLanguage(plainText);
}

function describeCorrection(result: TranscriptImportResult): string {
  const { correction } = result;
  if (correction.status === "skipped") {
    return "AI 校对：未启用";
  }
  if (correction.status === "failed") {
    return correction.message ?? "AI 校对未完成，已保留本地清理结果。";
  }

  const parts = [`AI 校对：修正 ${correction.corrections.length} 处`];
  if (correction.rejectedParagraphs > 0) {
    parts.push(`${correction.rejectedParagraphs} 段改动过大已保留原文`);
  }
  if (correction.status === "partial" && correction.message) {
    parts.push(correction.message);
  }
  return parts.join("；");
}

interface ImportedContent {
  contentJson: Article["contentJson"];
  plainText: string;
  sanitizedHtml: string;
}

import { isSafeImageUrl } from "../../../modules/articles/content";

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
    /<(?:a|b|blockquote|br|div|em|h[1-6]|i|img|li|ol|p|strong|ul)\b/iu.test(
      html,
    );

  return {
    html: hasSupportedMarkup ? html : "",
    text,
  };
}

export function NewArticlePage() {
  const navigate = useNavigate();
  const { store, refresh, pageFetcher, transcriptCorrector } = useStore();
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [language, setLanguage] = useState<ArticleLanguage>("unknown");
  const [articleDate, setArticleDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [imported, setImported] = useState<ImportedContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [useAiCorrection, setUseAiCorrection] = useState(true);
  const [transcriptProgress, setTranscriptProgress] = useState<string | null>(
    null,
  );
  const [transcriptResult, setTranscriptResult] =
    useState<TranscriptImportResult | null>(null);
  const transcriptLoading = transcriptProgress !== null;
  const wordCount = useMemo(
    () => imported?.plainText.trim().split(/\s+/u).filter(Boolean).length ?? 0,
    [imported],
  );

  function importClipboardContent(input: { html: string; text: string }) {
    setError(null);
    setTranscriptResult(null);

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
    const clipboardData = event.clipboardData;
    const items = Array.from(clipboardData.items || []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));
    const files = Array.from(clipboardData.files || []);
    const imageFile = imageItem
      ? imageItem.getAsFile()
      : files.find((file) => file.type.startsWith("image/"));

    if (imageFile) {
      event.preventDefault();
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        if (dataUrl && isSafeImageUrl(dataUrl)) {
          const contentJson: Article["contentJson"] = {
            type: "doc",
            content: [
              {
                type: "image",
                attrs: {
                  src: dataUrl,
                  alt: imageFile.name || "粘贴的图片",
                },
              },
            ],
          };
          const plainText = "[图片]";
          setImported({
            contentJson,
            plainText,
            sanitizedHtml: `<img src="${dataUrl}" alt="图片" />`,
          });
          setLanguage("unknown");
          if (!normalizeArticleTitle(title)) {
            const dateStr = new Date().toLocaleDateString("zh-CN", {
              month: "numeric",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            setTitle(`图片文章 (${dateStr})`);
          }
          window.scrollTo(0, 0);
        }
      };
      reader.readAsDataURL(imageFile);
      return;
    }

    event.preventDefault();
    importClipboardContent({
      html: clipboardData.getData("text/html"),
      text: clipboardData.getData("text/plain"),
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

  async function handleFetchTranscript() {
    setError(null);
    if (!parseVideoSourceUrl(videoUrl)) {
      setError(UNSUPPORTED_VIDEO_URL_MESSAGE);
      return;
    }

    setTranscriptResult(null);
    setTranscriptProgress("正在获取视频页面…");
    try {
      const result = await importVideoTranscript(videoUrl, {
        fetcher: pageFetcher,
        corrector: useAiCorrection ? transcriptCorrector : null,
        onProgress: (progress) => {
          setTranscriptProgress(describeTranscriptProgress(progress));
        },
      });
      const next = importArticleContent({
        html: "",
        text: result.paragraphs.join("\n\n"),
      });

      setImported(next);
      setTitle(normalizeArticleTitle(result.title) || suggestArticleTitle(next.plainText));
      setSourceUrl(result.sourceUrl);
      if (result.publishedAt) {
        setArticleDate(result.publishedAt.slice(0, 10));
      }
      setLanguage(transcriptLanguage(result.languageCode, next.plainText));
      setTranscriptResult(result);
      window.scrollTo(0, 0);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "获取视频文稿失败。",
      );
    } finally {
      setTranscriptProgress(null);
    }
  }

  function handleStartManualTyping() {
    setError(null);
    setTranscriptResult(null);
    setImported({
      contentJson: { type: "doc", content: [{ type: "paragraph" }] },
      plainText: "",
      sanitizedHtml: "",
    });
  }

  async function handleSave() {
    if (!imported || !imported.plainText.trim()) {
      setError("请先粘贴或输入文章正文。");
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

    const now = new Date();
    let createdAt = now.toISOString();
    if (articleDate && /^\d{4}-\d{2}-\d{2}$/.test(articleDate)) {
      const parts = articleDate.split("-").map(Number);
      const year = parts[0];
      const month = parts[1];
      const day = parts[2];
      if (year !== undefined && month !== undefined && day !== undefined) {
        const customDate = new Date(year, month - 1, day, now.getHours(), now.getMinutes(), now.getSeconds());
        if (!isNaN(customDate.getTime())) {
          createdAt = customDate.toISOString();
        }
      }
    }

    const article: Article = {
      id: crypto.randomUUID(),
      title: normalizedTitle,
      sourceUrl: normalizedUrl,
      language,
      contentJson: imported.contentJson,
      plainText: imported.plainText,
      contentVersion: 1,
      schemaVersion: ARTICLE_SCHEMA_VERSION,
      createdAt,
      updatedAt: createdAt,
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
          <h1>新建文章</h1>
          <p>粘贴网页正文、直接键盘输入，或输入 TED / YouTube / Vimeo 链接导入。</p>
        </div>
      </header>

      {error ? (
        <p className="status-message status-message--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.importLayout}>
        <aside className={`${styles.importPanel} panel`}>
          <form
            aria-label="视频文稿导入"
            className={styles.videoImport}
            onSubmit={(event) => {
              event.preventDefault();
              void handleFetchTranscript();
            }}
          >
            <div className="field">
              <label htmlFor="video-url">视频链接（获取文稿）</label>
              <input
                className="input"
                disabled={transcriptLoading}
                id="video-url"
                inputMode="url"
                onChange={(event) => setVideoUrl(event.target.value)}
                placeholder="YouTube / TED / Vimeo 链接"
                type="url"
                value={videoUrl}
              />
            </div>
            <label className={styles.checkboxField}>
              <input
                checked={useAiCorrection}
                disabled={transcriptLoading}
                onChange={(event) => setUseAiCorrection(event.target.checked)}
                type="checkbox"
              />
              <span>AI 校对识别错误的单词</span>
            </label>
            <button
              className="button button--secondary"
              disabled={transcriptLoading || !videoUrl.trim()}
              type="submit"
            >
              {transcriptProgress ?? "获取并整理文稿"}
            </button>
          </form>

          {transcriptResult ? (
            <div
              aria-label="视频文稿整理结果"
              className={styles.transcriptSummary}
              role="status"
            >
              <strong>已整理视频文稿</strong>
              <span>
                {[
                  PROVIDER_LABELS[transcriptResult.provider],
                  transcriptResult.speaker,
                  `${transcriptResult.paragraphs.length} 段`,
                  transcriptResult.isAutoGenerated
                    ? `${transcriptResult.captionLabel ?? "字幕"}（自动识别）`
                    : transcriptResult.captionLabel,
                  transcriptResult.publishedAt
                    ? `发布于 ${transcriptResult.publishedAt.slice(0, 10)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span>
                本地整理：删除 {transcriptResult.cleanup.removedSoundTags} 处非语音标注、
                {transcriptResult.cleanup.removedFillers} 个填充词、
                {transcriptResult.cleanup.removedRepeats} 个重复词
              </span>
              <span>{describeCorrection(transcriptResult)}</span>
              {transcriptResult.correction.corrections.length > 0 ? (
                <details className={styles.correctionDetails}>
                  <summary>
                    查看 AI 修正（{transcriptResult.correction.corrections.length}）
                  </summary>
                  <ul>
                    {transcriptResult.correction.corrections
                      .slice(0, MAX_VISIBLE_CORRECTIONS)
                      .map((correction, index) => (
                        <li key={`${index}-${correction.from}-${correction.to}`}>
                          <del>{correction.from || "（无）"}</del>
                          <span aria-hidden="true"> → </span>
                          <ins>{correction.to || "（删除）"}</ins>
                        </li>
                      ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="article-title">文章标题</label>
            <input
              className="input"
              id="article-title"
              maxLength={160}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="输入文章标题"
              value={title}
            />
          </div>

          <div className={styles.metaRow}>
            <div className="field">
              <label htmlFor="article-date">文章日期（可选）</label>
              <input
                className="input"
                id="article-date"
                onChange={(event) => setArticleDate(event.target.value)}
                type="date"
                value={articleDate}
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

          <button
            className="button button--primary"
            disabled={!imported || !imported.plainText.trim() || saving}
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
                <strong>点击此处粘贴文章或图片</strong>
                <p>支持直接粘贴网页正文、纯文本或截图</p>
              </div>
              <button
                className={`button button--secondary ${styles.manualTypeBtn}`}
                onClick={handleStartManualTyping}
                type="button"
              >
                键盘直接输入
              </button>
            </div>
          ) : (
            <div className={styles.previewWrap} key="article-preview">
              <div className={styles.previewHeader}>
                <div className={styles.previewHeaderMeta}>
                  <span>清洗后的文章预览</span>
                  {imported.plainText.trim() ? (
                    <span className={styles.previewCount}>
                      {imported.plainText.length.toLocaleString("zh-CN")} 字 · 约{" "}
                      {wordCount.toLocaleString("zh-CN")} 词
                    </span>
                  ) : null}
                </div>
                <button
                  className="button button--ghost"
                  onClick={() => {
                    setImported(null);
                    setTranscriptResult(null);
                    setError(null);
                    window.scrollTo(0, 0);
                  }}
                  type="button"
                >
                  重新粘贴
                </button>
              </div>
              <div className={styles.previewBody}>
                <ArticlePreview
                  content={imported.contentJson}
                  editable
                  onChange={(nextJson, nextPlainText) => {
                    setImported((current) =>
                      current
                        ? {
                            ...current,
                            contentJson: nextJson,
                            plainText: nextPlainText,
                          }
                        : {
                            contentJson: nextJson,
                            plainText: nextPlainText,
                            sanitizedHtml: "",
                          },
                    );
                    if (nextPlainText.trim() && language === "unknown") {
                      setLanguage(detectArticleLanguage(nextPlainText));
                    }
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
