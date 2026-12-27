import { useState, type FormEvent, useEffect, useRef } from "react";
import styles from "./highlight-note-editor.module.css";

interface HighlightNoteEditorProps {
  initialNote: string | undefined;
  onSave: (note: string) => Promise<void>;
  onTranslate?: () => Promise<string>;
  onAddToVocabulary?: () => Promise<void>;
  disabled?: boolean;
}

export function HighlightNoteEditor({
  initialNote,
  onSave,
  onTranslate,
  onAddToVocabulary,
  disabled,
}: HighlightNoteEditorProps) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(initialNote ?? "");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [addingVocab, setAddingVocab] = useState(false);
  const [vocabDone, setVocabDone] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) {
      setNote(initialNote ?? "");
    }
  }, [editing, initialNote]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
      inputRef.current.setSelectionRange(inputRef.current.value.length, inputRef.current.value.length);
    }
  }, [editing]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || disabled) return;
    setSaving(true);
    try {
      await onSave(note);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setNote(initialNote ?? "");
    setEditing(false);
  }

  async function handleTranslate() {
    if (translating || disabled || !onTranslate) return;
    setTranslating(true);
    // If not editing yet, switch to edit mode so user sees the progress
    if (!editing) {
      setEditing(true);
    }
    try {
      const result = await onTranslate();
      setNote((prev) => {
        const separator = prev.trim() ? "\n\n" : "";
        return prev + separator + result;
      });
    } catch (caught) {
      window.alert(caught instanceof Error ? caught.message : "翻译失败。");
    } finally {
      setTranslating(false);
    }
  }

  async function handleAddToVocab() {
    if (addingVocab || disabled || !onAddToVocabulary) return;
    setAddingVocab(true);
    try {
      await onAddToVocabulary();
      setVocabDone(true);
      setTimeout(() => setVocabDone(false), 3000);
    } catch (caught) {
      window.alert(
        caught instanceof Error ? caught.message : "加入生词本失败。",
      );
    } finally {
      setAddingVocab(false);
    }
  }

  if (editing) {
    return (
      <form className={styles.editorForm} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className={styles.textarea}
          disabled={saving || disabled}
          onChange={(e) => setNote(e.target.value)}
          placeholder="写下你的批注..."
          value={note}
          rows={3}
        />
        <div className={styles.actions}>
          {onTranslate ? (
            <button
              className={`button button--ghost ${styles.translateButton}`}
              disabled={saving || translating || disabled}
              onClick={handleTranslate}
              type="button"
            >
              {translating ? "翻译中…" : "AI 翻译"}
            </button>
          ) : null}
          <button
            className={`button button--ghost ${styles.cancelButton}`}
            disabled={saving || translating || disabled}
            onClick={handleCancel}
            type="button"
          >
            取消
          </button>
          <button
            className={`button button--primary ${styles.saveButton}`}
            disabled={saving || translating || disabled}
            type="submit"
          >
            {saving ? "保存中" : "保存"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className={styles.displayArea} onClick={(e) => e.stopPropagation()}>
      {initialNote ? (
        <div className={styles.noteBox}>
          <div className={styles.noteHeader}>
            <span className={styles.noteLabel}>
              <svg aria-hidden="true" fill="none" height="11" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="11">
                <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              <span>批注</span>
            </span>
          </div>
          <p className={styles.noteText}>{initialNote}</p>
        </div>
      ) : null}
      <div className={styles.displayActions}>
        <button
          className={styles.actionBtn}
          disabled={disabled}
          onClick={() => setEditing(true)}
          type="button"
        >
          <svg aria-hidden="true" fill="none" height="12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="12">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          <span>{initialNote ? "修改批注" : "添加批注"}</span>
        </button>
        {onTranslate ? (
          <button
            className={styles.actionBtn}
            disabled={disabled || translating}
            onClick={handleTranslate}
            type="button"
          >
            <svg aria-hidden="true" fill="none" height="12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="12">
              <path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
            </svg>
            <span>{translating ? "翻译中…" : "AI 翻译"}</span>
          </button>
        ) : null}
        {onAddToVocabulary ? (
          <button
            className={`${styles.actionBtn} ${vocabDone ? (styles.actionBtnSuccess ?? "") : ""}`}
            disabled={disabled || addingVocab}
            onClick={handleAddToVocab}
            type="button"
          >
            <svg aria-hidden="true" fill="none" height="12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="12">
              {vocabDone ? (
                <path d="M20 6L9 17l-5-5" />
              ) : (
                <>
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  <path d="M12 6v6M9 9h6" />
                </>
              )}
            </svg>
            <span>
              {vocabDone
                ? "✓ 已加入"
                : addingVocab
                  ? "收录中…"
                  : "+ 生词本"}
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
