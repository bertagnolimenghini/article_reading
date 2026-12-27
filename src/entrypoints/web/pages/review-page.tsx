import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { BulkImportEntry } from "../../../modules/vocabulary/bulk-import";
import { parseBulkImportText } from "../../../modules/vocabulary/bulk-import";
import type { VocabularyWord } from "../../../shared/domain";
import { playEnglishPronunciation } from "../../../shared/speech";
import { useStore } from "../store-context";
import styles from "./review.module.css";

export function ReviewPage() {
  const { store } = useStore();
  const [activeTab, setActiveTab] = useState<"due" | "all">("due");
  const [loading, setLoading] = useState(true);
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedSessionCount, setReviewedSessionCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  async function loadWords() {
    setLoading(true);
    try {
      const list = await store.listVocabulary();
      setWords(list);
      setCurrentIndex(0);
      setIsFlipped(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWords();
  }, [store]);

  const dueWords = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return words.filter((w) => w.nextReviewAt <= today);
  }, [words]);

  const activeReviewList = activeTab === "due" ? dueWords : words;
  const currentWord = activeReviewList[currentIndex];

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return words;
    return words.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        (w.meaning && w.meaning.toLowerCase().includes(q)) ||
        (w.phonetic && w.phonetic.toLowerCase().includes(q)),
    );
  }, [words, searchQuery]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        !currentWord
      ) {
        return;
      }

      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key.toLowerCase() === "p" || e.key.toLowerCase() === "r") {
        e.preventDefault();
        playEnglishPronunciation(currentWord.word);
      } else if (isFlipped) {
        if (e.key === "1") {
          e.preventDefault();
          void handleFeedback("forgot");
        } else if (e.key === "2") {
          e.preventDefault();
          void handleFeedback("vague");
        } else if (e.key === "3") {
          e.preventDefault();
          void handleFeedback("remembered");
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentWord, isFlipped, activeTab]);

  async function handleFeedback(feedback: "forgot" | "vague" | "remembered") {
    if (!currentWord) return;

    await store.reviewVocabularyWord(currentWord.id, feedback);
    setReviewedSessionCount((c) => c + 1);

    // 更新本地状态中的对应词
    setWords((prev) =>
      prev.map((w) =>
        w.id === currentWord.id
          ? {
              ...w,
              reviewCount: w.reviewCount + 1,
              stage: feedback === "remembered" ? w.stage + 1 : 1,
            }
          : w,
      ),
    );

    setIsFlipped(false);
    if (currentIndex < activeReviewList.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      // 当前复习队列已全部完成，重新刷新列表
      await loadWords();
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("确定从生词本中移除该词吗？")) return;
    await store.deleteVocabularyWord(id);
    setWords((prev) => prev.filter((w) => w.id !== id));
  }

  // ---- 批量导入状态 ----
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkPreview, setBulkPreview] = useState<BulkImportEntry[] | null>(null);
  const [bulkParseError, setBulkParseError] = useState<string | null>(null);
  const [bulkSkipped, setBulkSkipped] = useState<
    Array<{ lineNumber: number; reason: string; raw: string }>
  >([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    added: number;
    skippedDuplicate: number;
  } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleBulkParse() {
    setBulkParseError(null);
    setBulkPreview(null);
    setBulkResult(null);
    try {
      const result = parseBulkImportText(bulkText);
      setBulkPreview(result.entries);
      setBulkSkipped(result.skippedLines);
    } catch (err) {
      setBulkParseError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleBulkImport() {
    if (!bulkPreview || bulkPreview.length === 0) return;
    setBulkImporting(true);
    setBulkResult(null);

    let added = 0;
    let skippedDuplicate = 0;

    for (const entry of bulkPreview) {
      const existing = await store.getVocabularyWordByWord(entry.word);
      if (existing) {
        skippedDuplicate++;
        continue;
      }
      await store.createVocabularyWord({
        word: entry.word,
        meaning: entry.meaning,
        phonetic: entry.phonetic,
        sourceSentence: entry.sourceSentence ?? "",
      });
      added++;
    }

    setBulkImporting(false);
    setBulkResult({ added, skippedDuplicate });
    setBulkPreview(null);
    setBulkText("");
    setBulkSkipped([]);

    // 刷新单词列表
    await loadWords();
  }

  function handleCloseBulkImport() {
    setShowBulkImport(false);
    setBulkText("");
    setBulkPreview(null);
    setBulkParseError(null);
    setBulkSkipped([]);
    setBulkResult(null);
  }

  function renderSentenceWithHighlight(sentence: string, targetWord: string) {
    if (!sentence) return null;
    const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = sentence.split(regex);
    return parts.map((part, index) =>
      part.toLowerCase() === targetWord.toLowerCase() ? (
        <span key={index} className={styles.highlightedWord}>
          {part}
        </span>
      ) : (
        part
      ),
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <p className="eyebrow">生词复习</p>
          <h1>艾宾浩斯背单词</h1>
        </div>
        <div className={styles.tabs} role="tablist">
          <button
            className={`${styles.tab} ${activeTab === "due" ? styles.activeTab : ""}`}
            onClick={() => {
              setActiveTab("due");
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            type="button"
          >
            今日待复习 ({dueWords.length})
          </button>
          <button
            className={`${styles.tab} ${activeTab === "all" ? styles.activeTab : ""}`}
            onClick={() => {
              setActiveTab("all");
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            type="button"
          >
            生词库 ({words.length})
          </button>
        </div>
      </div>

      {loading ? (
        <p className="status-message">正在加载生词…</p>
      ) : activeTab === "due" ? (
        activeReviewList.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon} aria-hidden="true">
              <svg
                fill="none"
                height="24"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                width="24"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <h2>今日复习任务已达成！</h2>
            <p className="meta-text" style={{ marginTop: 8 }}>
              {reviewedSessionCount > 0
                ? `本次已复习 ${reviewedSessionCount} 个单词，已自动计入学习打卡。`
                : "今天没有到期的生词。保持节奏，快去读篇新文章收录生词吧！"}
            </p>
            <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              {words.length > 0 ? (
                <button
                  className="button button--secondary"
                  onClick={() => {
                    setActiveTab("all");
                    setSearchQuery("");
                  }}
                  type="button"
                >
                  浏览全部生词 ({words.length})
                </button>
              ) : null}
              <Link className="button button--primary" to="/articles">
                去读文章
              </Link>
              <Link className="button button--ghost" to="/calendar">
                查看打卡日历
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{
                  width: `${((currentIndex + 1) / activeReviewList.length) * 100}%`,
                }}
              />
            </div>

            {currentWord ? (
              <>
                <div className={styles.cardContainer}>
                  <div
                    className={styles.flashcard}
                    onClick={() => setIsFlipped((f) => !f)}
                    role="button"
                    tabIndex={0}
                  >
                    <div>
                      <div className={styles.cardTop}>
                        <span>
                          进度 {currentIndex + 1} / {activeReviewList.length}
                        </span>
                        <span className={styles.stageBadge}>
                          遗忘阶段 {currentWord.stage} · 复习 {currentWord.reviewCount} 次
                        </span>
                      </div>

                      <div className={styles.wordArea}>
                        <h2 className={styles.wordTitle}>{currentWord.word}</h2>
                        <button
                          aria-label="发音"
                          className={styles.audioButton}
                          onClick={(e) => {
                            e.stopPropagation();
                            playEnglishPronunciation(currentWord.word);
                          }}
                          type="button"
                        >
                          <svg
                            aria-hidden="true"
                            fill="none"
                            height="14"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            viewBox="0 0 24 24"
                            width="14"
                          >
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                          </svg>
                        </button>
                      </div>

                      {currentWord.phonetic ? (
                        <div className={styles.phonetic}>[{currentWord.phonetic}]</div>
                      ) : null}

                      {currentWord.sourceSentence ? (
                        <div className={styles.sentenceBox}>
                          <small style={{ color: "var(--muted)", display: "block", marginBottom: 4 }}>
                            原句语境：
                          </small>
                          {renderSentenceWithHighlight(
                            currentWord.sourceSentence,
                            currentWord.word,
                          )}
                        </div>
                      ) : null}
                    </div>

                    {isFlipped ? (
                      <div className={styles.meaningBox}>
                        <div className={styles.meaningTitle}>语境中文释义</div>
                        <p className={styles.meaningText}>{currentWord.meaning}</p>
                      </div>
                    ) : (
                      <div className={styles.flipHint}>
                        轻触卡片或按空格翻转查看释义 · 按 P 键朗读
                      </div>
                    )}
                  </div>
                </div>

                {isFlipped ? (
                  <div className={styles.actionRow}>
                    <button
                      className={styles.actionButtonForgot}
                      onClick={() => handleFeedback("forgot")}
                      type="button"
                    >
                      忘了 <span className={styles.keyboardHint}>(1)</span>
                    </button>
                    <button
                      className={styles.actionButtonVague}
                      onClick={() => handleFeedback("vague")}
                      type="button"
                    >
                      模糊 <span className={styles.keyboardHint}>(2)</span>
                    </button>
                    <button
                      className={styles.actionButtonRemember}
                      onClick={() => handleFeedback("remembered")}
                      type="button"
                    >
                      记住了 <span className={styles.keyboardHint}>(3)</span>
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </>
        )
      ) : (
        /* 全部生词库列表视图 */
        <div>
          {/* 搜索栏 + 批量导入按钮 */}
          <div className={styles.searchBarWrapper}>
            <input
              className={styles.searchInput}
              placeholder="搜索生词、音标或中文释义…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              type="search"
            />
            <button
              className={styles.bulkImportToggle}
              onClick={() => {
                if (showBulkImport) {
                  handleCloseBulkImport();
                } else {
                  setShowBulkImport(true);
                  setBulkResult(null);
                  setTimeout(() => textareaRef.current?.focus(), 80);
                }
              }}
              type="button"
              aria-expanded={showBulkImport}
            >
              {showBulkImport ? "取消导入" : "批量导入"}
            </button>
          </div>

          {/* 批量导入面板 */}
          {showBulkImport ? (
            <div className={styles.bulkImportPanel}>
              {/* 格式规范指南卡片 */}
              <div className={styles.bulkFormatGuide}>
                <div className={styles.bulkFormatHeader}>
                  <div className={styles.bulkFormatHeaderTitle}>
                    <svg
                      aria-hidden="true"
                      fill="none"
                      height="16"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                      width="16"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" x2="8" y1="13" y2="13" />
                      <line x1="16" x2="8" y1="17" y2="17" />
                      <polyline points="10 9 9 9 8 9" />
                    </svg>
                    <span>批量导入格式说明</span>
                  </div>
                  <span className={styles.bulkFormatTip}>
                    自动跳过生词库已有词，绝不覆盖或重置既有艾宾浩斯复习进度
                  </span>
                </div>

                <div className={styles.bulkFormatGrid}>
                  {/* 格式一：纯文本 */}
                  <div className={styles.bulkFormatCardItem}>
                    <div className={styles.bulkFormatCardItemTop}>
                      <span className={styles.bulkFormatBadgePrimary}>格式一：纯文本（推荐）</span>
                      <span className={styles.bulkFormatRule}>每行一词 · 竖线或 Tab 分隔</span>
                    </div>
                    <div className={styles.bulkFormatSyntax}>
                      <code>单词 | 中文释义 | [音标（可选）]</code>
                    </div>
                    <pre className={styles.bulkFormatPre}>{`ephemeral | 短暂的 | ɪˈfemərəl\nserendipity | 意外发现好运的能力 | ˌserənˈdɪpɪti\nubiquitous | 无处不在的\n# 以 # 开头的行为注释，自动跳过`}</pre>
                    <p className={styles.bulkFormatNote}>
                      提示：支持半角 <code>|</code> 与全角 <code>｜</code>；音标方括号可带可不带。
                    </p>
                  </div>

                  {/* 格式二：JSON */}
                  <div className={styles.bulkFormatCardItem}>
                    <div className={styles.bulkFormatCardItemTop}>
                      <span className={styles.bulkFormatBadgeSecondary}>格式二：JSON 数组</span>
                      <span className={styles.bulkFormatRule}>适用于词典与外部应用导出</span>
                    </div>
                    <div className={styles.bulkFormatSyntax}>
                      <code>[ &#123; "word": "...", "meaning": "..." &#125; ]</code>
                    </div>
                    <pre className={styles.bulkFormatPre}>{`[\n  {\n    "word": "ephemeral",\n    "meaning": "短暂的",\n    "phonetic": "ɪˈfemərəl",\n    "sourceSentence": "Life is ephemeral."\n  }\n]`}</pre>
                    <p className={styles.bulkFormatNote}>
                      提示：<code>phonetic</code> 与 <code>sourceSentence</code> 为可选属性。
                    </p>
                  </div>
                </div>
              </div>

              {/* 文本输入工具栏 */}
              <div className={styles.bulkInputToolbar}>
                <label className={styles.bulkInputLabel} htmlFor="bulk-import-input">
                  输入待导入文本：
                </label>
                <div className={styles.bulkSampleActions}>
                  <button
                    className={styles.sampleButton}
                    onClick={() => {
                      setBulkText(
                        `# 批量导入示例（纯文本）\nephemeral | 短暂的，朝生暮死的 | ɪˈfemərəl\nserendipity | 意外发现好运的能力 | ˌserənˈdɪpɪti\nubiquitous | 无处不在的，普遍存在的 | juːˈbɪkwɪtəs`,
                      );
                      setBulkPreview(null);
                      setBulkParseError(null);
                      setBulkResult(null);
                      textareaRef.current?.focus();
                    }}
                    type="button"
                  >
                    填入文本示例
                  </button>
                  <button
                    className={styles.sampleButton}
                    onClick={() => {
                      setBulkText(
                        JSON.stringify(
                          [
                            {
                              word: "ephemeral",
                              meaning: "短暂的，朝生暮死的",
                              phonetic: "ɪˈfemərəl",
                              sourceSentence: "Fame in the modern age can be ephemeral.",
                            },
                            {
                              word: "serendipity",
                              meaning: "意外发现好运的能力",
                              phonetic: "ˌserənˈdɪpɪti",
                              sourceSentence: "Finding this rare book was pure serendipity.",
                            },
                            {
                              word: "ubiquitous",
                              meaning: "无处不在的，普遍存在的",
                              phonetic: "juːˈbɪkwɪtəs",
                              sourceSentence: "Smartphones have become ubiquitous in daily life.",
                            },
                          ],
                          null,
                          2,
                        ),
                      );
                      setBulkPreview(null);
                      setBulkParseError(null);
                      setBulkResult(null);
                      textareaRef.current?.focus();
                    }}
                    type="button"
                  >
                    填入 JSON 示例
                  </button>
                  {bulkText ? (
                    <button
                      className={styles.sampleButtonGhost}
                      onClick={() => {
                        setBulkText("");
                        setBulkPreview(null);
                        setBulkParseError(null);
                        setBulkResult(null);
                        textareaRef.current?.focus();
                      }}
                      type="button"
                    >
                      清空
                    </button>
                  ) : null}
                </div>
              </div>

              <textarea
                ref={textareaRef}
                id="bulk-import-input"
                className={styles.bulkTextarea}
                placeholder={"在此粘贴单词列表，例如：\nephemeral | 短暂的 | ɪˈfemərəl\nserendipity | 意外发现好运的能力 | ˌserənˈdɪpɪti\n..."}
                value={bulkText}
                onChange={(e) => {
                  setBulkText(e.target.value);
                  setBulkPreview(null);
                  setBulkParseError(null);
                  setBulkResult(null);
                }}
                rows={7}
                spellCheck={false}
                aria-label="批量导入单词文本"
              />

              {bulkParseError ? (
                <p className={styles.bulkError} role="alert">{bulkParseError}</p>
              ) : null}

              <div className={styles.bulkActions}>
                <button
                  className="button button--secondary"
                  onClick={handleBulkParse}
                  type="button"
                  disabled={!bulkText.trim()}
                >
                  解析预览
                </button>
                {bulkPreview !== null && bulkPreview.length > 0 ? (
                  <button
                    className="button button--primary"
                    onClick={() => { void handleBulkImport(); }}
                    type="button"
                    disabled={bulkImporting}
                  >
                    {bulkImporting ? "导入中…" : `确认导入 ${bulkPreview.length} 个单词`}
                  </button>
                ) : null}
              </div>

              {/* 解析预览列表 */}
              {bulkPreview !== null ? (
                bulkPreview.length === 0 ? (
                  <p className={styles.bulkEmpty}>未解析到有效单词，请检查格式。</p>
                ) : (
                  <div className={styles.bulkPreviewBox}>
                    <p className={styles.bulkPreviewTitle}>
                      已解析 {bulkPreview.length} 个单词
                      {bulkSkipped.length > 0
                        ? `，跳过 ${bulkSkipped.length} 行`
                        : ""}
                    </p>
                    <ul className={styles.bulkPreviewList}>
                      {bulkPreview.map((entry, i) => (
                        <li key={i} className={styles.bulkPreviewItem}>
                          <span className={styles.bulkPreviewWord}>{entry.word}</span>
                          {entry.phonetic ? (
                            <span className={styles.bulkPreviewPhonetic}>[{entry.phonetic}]</span>
                          ) : null}
                          <span className={styles.bulkPreviewMeaning}>{entry.meaning}</span>
                        </li>
                      ))}
                    </ul>
                    {bulkSkipped.length > 0 ? (
                      <details className={styles.bulkSkippedDetails}>
                        <summary>查看被跳过的 {bulkSkipped.length} 行</summary>
                        <ul className={styles.bulkSkippedList}>
                          {bulkSkipped.map((s, i) => (
                            <li key={i}>
                              第 {s.lineNumber} 行：{s.reason}
                              {s.raw ? <code> — {s.raw.slice(0, 60)}</code> : null}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                )
              ) : null}

              {/* 导入结果 */}
              {bulkResult !== null ? (
                <div className={styles.bulkResultBox} role="status">
                  <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="16"><path d="M20 6L9 17l-5-5" /></svg>
                  导入完成：新增 {bulkResult.added} 个单词
                  {bulkResult.skippedDuplicate > 0
                    ? `，跳过已有单词 ${bulkResult.skippedDuplicate} 个`
                    : ""}
                </div>
              ) : null}
            </div>
          ) : null}

          {filteredWords.length === 0 ? (
            <div className={styles.emptyState}>
              <h2>{searchQuery ? "未找到匹配的生词" : "生词库为空"}</h2>
              <p className="meta-text" style={{ marginTop: 8 }}>
                {searchQuery
                  ? "尝试更换关键词搜索"
                  : "在阅读文章时，选中不认识的专业词汇即可一键收录。"}
              </p>
              {!searchQuery ? (
                <Link
                  className="button button--primary"
                  style={{ marginTop: 20 }}
                  to="/articles"
                >
                  前往文章库
                </Link>
              ) : null}
            </div>
          ) : (
            <ul className={styles.wordList}>
              {filteredWords.map((w) => (
                <li key={w.id} className={styles.wordListItem}>
                  <div className={styles.wordItemMain}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className={styles.wordItemWord}>{w.word}</span>
                      {w.phonetic ? (
                        <span className="meta-text" style={{ fontSize: 13 }}>
                          [{w.phonetic}]
                        </span>
                      ) : null}
                      <button
                        className={styles.audioButton}
                        style={{ width: 28, height: 28 }}
                        onClick={() => playEnglishPronunciation(w.word)}
                        type="button"
                        aria-label={`朗读 ${w.word}`}
                      >
                        <svg
                          aria-hidden="true"
                          fill="none"
                          height="13"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          width="13"
                        >
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                        </svg>
                      </button>
                    </div>
                    <span className={styles.wordItemMeaning}>{w.meaning}</span>
                  </div>
                  <div className={styles.wordItemMeta}>
                    <span>阶段 {w.stage}</span>
                    <span>下次：{w.nextReviewAt}</span>
                    <button
                      className="button button--ghost"
                      style={{ fontSize: 12, padding: "2px 8px", color: "var(--danger)" }}
                      onClick={() => handleDelete(w.id)}
                      type="button"
                    >
                      移除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
