import { useState, type FormEvent, useEffect, useRef } from "react";
import styles from "./highlight-note-editor.module.css";

interface HighlightNoteEditorProps {
  initialNote: string | undefined;
  onSave: (note: string) => Promise<void>;
  onTranslate?: () => Promise<string>;
  disabled?: boolean;
}

export function HighlightNoteEditor({
  initialNote,
  onSave,
  onTranslate,
  disabled,
}: HighlightNoteEditorProps) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(initialNote ?? "");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) {
      setNote(initialNote ?? "");
    }
  }, [editing, initialNote]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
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
        <p className={styles.noteText}>{initialNote}</p>
      ) : null}
      <div className={styles.displayActions}>
        <button
          className={styles.editButton}
          disabled={disabled}
          onClick={() => setEditing(true)}
          type="button"
        >
          {initialNote ? "修改批注" : "添加批注"}
        </button>
        {onTranslate ? (
          <button
            className={styles.translateButtonSmall}
            disabled={disabled || translating}
            onClick={handleTranslate}
            type="button"
          >
            AI 翻译
          </button>
        ) : null}
      </div>
    </div>
  );
}
