import { Extension, type JSONContent } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";

import {
  classifyHighlight,
  createHighlightContext,
  validateHighlightAnchor,
} from "../../../modules/highlights";
import { HIGHLIGHT_KIND_LABELS, HIGHLIGHT_KIND_ORDER } from "../../../shared/constants";
import type {
  ArticleLanguage,
  Highlight,
  HighlightKind,
} from "../../../shared/domain";
import { createArticleExtensions } from "../../../shared/tiptap";
import styles from "./highlighted-article.module.css";

const highlightDecorationKey = new PluginKey<DecorationSet>(
  "article-reading-highlights",
);

interface HighlightDecorationMeta {
  highlights: Highlight[];
  articleContentVersion: number;
}

function buildDecorations(
  document: ProseMirrorNode,
  highlights: Highlight[],
  articleContentVersion: number,
) {
  const decorations: Decoration[] = [];

  for (const highlight of highlights) {
    if (
      !validateHighlightAnchor(
        document,
        articleContentVersion,
        highlight,
      ).valid
    ) {
      continue;
    }

    decorations.push(
      Decoration.inline(
        highlight.from,
        highlight.to,
        {
          class: `reading-highlight reading-highlight--${highlight.kind}`,
          "data-highlight-id": highlight.id,
          title: `${HIGHLIGHT_KIND_LABELS[highlight.kind]}高亮`,
        },
        {
          highlightId: highlight.id,
          inclusiveStart: false,
          inclusiveEnd: false,
        },
      ),
    );
  }

  return DecorationSet.create(document, decorations);
}

const HighlightDecorations = Extension.create({
  name: "articleReadingHighlights",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: highlightDecorationKey,
        state: {
          init: (_, state) => DecorationSet.create(state.doc, []),
          apply: (transaction, previous) => {
            const meta = transaction.getMeta(highlightDecorationKey) as
              | HighlightDecorationMeta
              | undefined;

            if (meta) {
              return buildDecorations(
                transaction.doc,
                meta.highlights,
                meta.articleContentVersion,
              );
            }

            return previous.map(transaction.mapping, transaction.doc);
          },
        },
        props: {
          decorations: (state) =>
            highlightDecorationKey.getState(state) ?? null,
        },
      }),
    ];
  },
});

export interface CreateHighlightRequest {
  kind: HighlightKind;
  from: number;
  to: number;
  selectedText: string;
  prefixText: string;
  suffixText: string;
}

interface MenuPosition {
  left: number;
  top: number;
}

interface CreateMenuState {
  mode: "create";
  position: MenuPosition;
  from: number;
  to: number;
  selectedText: string;
  predictedKind: HighlightKind;
}

interface EditMenuState {
  mode: "edit";
  position: MenuPosition;
  highlight: Highlight;
}

type MenuState = CreateMenuState | EditMenuState;

interface HighlightedArticleProps {
  articleId: string;
  articleContentVersion: number;
  content: JSONContent;
  highlights: Highlight[];
  highlightsReady: boolean;
  language: ArticleLanguage;
  targetHighlightId: string | null;
  onCreate: (request: CreateHighlightRequest) => Promise<void>;
  onDelete: (highlightId: string) => Promise<void>;
  onUpdateKind: (
    highlightId: string,
    kind: HighlightKind,
  ) => Promise<void>;
  onInteractionError: (message: string) => void;
}

function getRangePosition(rect: DOMRect): MenuPosition {
  return {
    left: Math.max(180, Math.min(window.innerWidth - 180, rect.left + rect.width / 2)),
    top: Math.max(12, rect.top - 12),
  };
}

function getSelectionPositions(view: EditorView) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (
    !view.dom.contains(range.startContainer) ||
    !view.dom.contains(range.endContainer)
  ) {
    return null;
  }

  try {
    let from = view.posAtDOM(range.startContainer, range.startOffset, -1);
    let to = view.posAtDOM(range.endContainer, range.endOffset, 1);
    if (to < from) {
      [from, to] = [to, from];
    }

    const rawText = view.state.doc.textBetween(from, to, "\n", "\n");
    const leadingWhitespace = rawText.length - rawText.trimStart().length;
    const trailingWhitespace = rawText.length - rawText.trimEnd().length;
    from += leadingWhitespace;
    to -= trailingWhitespace;

    if (to <= from) {
      return null;
    }

    return {
      from,
      to,
      selectedText: view.state.doc.textBetween(from, to, "\n", "\n"),
      rect: range.getBoundingClientRect(),
    };
  } catch {
    return null;
  }
}

export function HighlightedArticle({
  articleId,
  articleContentVersion,
  content,
  highlights,
  highlightsReady,
  language,
  targetHighlightId,
  onCreate,
  onDelete,
  onUpdateKind,
  onInteractionError,
}: HighlightedArticleProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [busy, setBusy] = useState(false);
  const editor = useEditor(
    {
      extensions: [...createArticleExtensions(), HighlightDecorations],
      content,
      editable: false,
      editorProps: {
        attributes: {
          "aria-label": "只读文章正文",
          class: "reading-document",
          "data-article-id": articleId,
          tabindex: "0",
        },
      },
    },
    [articleId],
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const lastScrolledHighlightIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!targetHighlightId) {
      lastScrolledHighlightIdRef.current = null;
    }
  }, [targetHighlightId]);
  const highlightsById = useMemo(
    () => new Map(highlights.map((highlight) => [highlight.id, highlight])),
    [highlights],
  );

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }

    const transaction = editor.state.tr.setMeta(highlightDecorationKey, {
      highlights,
      articleContentVersion,
    } satisfies HighlightDecorationMeta);
    editor.view.dispatch(transaction);
  }, [articleContentVersion, editor, highlights]);

  useEffect(() => {
    if (!editor || !targetHighlightId) {
      return;
    }

    if (!highlightsReady) {
      return;
    }

    if (lastScrolledHighlightIdRef.current === targetHighlightId) {
      return;
    }

    const targetHighlight = highlightsById.get(targetHighlightId);
    if (!targetHighlight) {
      onInteractionError("没有找到这条高亮记录。");
      return;
    }

    const validation = validateHighlightAnchor(
      editor.state.doc,
      articleContentVersion,
      targetHighlight,
    );
    if (!validation.valid) {
      onInteractionError(
        `该高亮已失效：${validation.message}，已停止定位。`,
      );
      return;
    }

    let emphasisTimeout: number | undefined;
    const animationFrame = window.requestAnimationFrame(() => {
      const targets = editor.view.dom.querySelectorAll<HTMLElement>(
        "[data-highlight-id]",
      );
      const target = Array.from(targets).find(
        (element) => element.dataset.highlightId === targetHighlightId,
      );
      if (!target) {
        onInteractionError("该高亮与当前正文不一致，无法安全定位。");
        return;
      }

      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add("reading-highlight--target");
      lastScrolledHighlightIdRef.current = targetHighlightId;
      emphasisTimeout = window.setTimeout(() => {
        target.classList.remove("reading-highlight--target");
      }, 1600);
    });

    return () => {
      window.cancelAnimationFrame(animationFrame);
      if (emphasisTimeout !== undefined) {
        window.clearTimeout(emphasisTimeout);
      }
    };
  }, [
    articleContentVersion,
    editor,
    highlightsById,
    highlightsReady,
    onInteractionError,
    targetHighlightId,
  ]);

  const isTouchInteractionRef = useRef(false);
  const selectionDebounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(null);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!menu) {
      return;
    }

    // 在触摸交互（如手机长按选词）下不主动将焦点移到菜单按钮，
    // 避免移动端 WebView 失去文本焦点导致原生选区手柄立即消失，阻碍用户拖动手柄划选短语。
    if (isTouchInteractionRef.current) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    return () => {
      window.cancelAnimationFrame(animationFrame);
    };
  }, [menu]);

  useEffect(() => {
    function handleSelectionChange() {
      if (!editor || editor.isDestroyed) {
        return;
      }

      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        return;
      }

      const range = selection.getRangeAt(0);
      if (
        !editor.view.dom.contains(range.startContainer) ||
        !editor.view.dom.contains(range.endContainer)
      ) {
        return;
      }

      if (selectionDebounceTimerRef.current !== null) {
        window.clearTimeout(selectionDebounceTimerRef.current);
      }
      selectionDebounceTimerRef.current = window.setTimeout(() => {
        handleSelectionEnd();
      }, 160);
    }

    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      if (selectionDebounceTimerRef.current !== null) {
        window.clearTimeout(selectionDebounceTimerRef.current);
      }
    };
  }, [editor, highlights, language]);

  useEffect(() => {
    function handlePointerDownOutside(event: PointerEvent) {
      if (!menu) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (menuRef.current?.contains(target)) {
        return;
      }

      if (editor?.view.dom.contains(target)) {
        return;
      }

      setMenu(null);
    }

    window.addEventListener("pointerdown", handlePointerDownOutside);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDownOutside);
    };
  }, [editor, menu]);

  function handleSelectionEnd() {
    if (!editor) {
      return;
    }

    const selection = getSelectionPositions(editor.view);
    if (!selection) {
      return;
    }

    const endPosition = Math.max(selection.from, selection.to - 1);
    const fromResolved = editor.state.doc.resolve(selection.from);
    const toResolved = editor.state.doc.resolve(endPosition);

    if (
      fromResolved.parent !== toResolved.parent ||
      !fromResolved.parent.isTextblock
    ) {
      setMenu(null);
      onInteractionError("MVP 仅支持在同一段落内创建高亮。");
      return;
    }

    const overlaps = highlights.some(
      (highlight) =>
        highlight.from < selection.to && selection.from < highlight.to,
    );
    if (overlaps) {
      setMenu(null);
      onInteractionError("该选区与已有高亮重叠，请调整选区后重试。");
      return;
    }

    setMenu({
      mode: "create",
      position: getRangePosition(selection.rect),
      from: selection.from,
      to: selection.to,
      selectedText: selection.selectedText,
      predictedKind: classifyHighlight(selection.selectedText, language),
    });
  }

  function handleArticleClick(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const highlightElement = target.closest<HTMLElement>("[data-highlight-id]");
    const highlightId = highlightElement?.dataset.highlightId;
    if (!highlightId || !highlightElement) {
      return;
    }

    const highlight = highlightsById.get(highlightId);
    if (!highlight) {
      return;
    }

    event.preventDefault();
    const rect = highlightElement.getBoundingClientRect();
    setMenu({
      mode: "edit",
      position: getRangePosition(rect),
      highlight,
    });
  }

  async function createHighlight(kind: HighlightKind) {
    if (!editor || !menu || menu.mode !== "create" || busy) {
      return;
    }

    setBusy(true);
    try {
      const context = createHighlightContext(
        editor.state.doc,
        menu.from,
        menu.to,
      );
      await onCreate({
        kind,
        from: menu.from,
        to: menu.to,
        selectedText: menu.selectedText,
        prefixText: context.prefixText,
        suffixText: context.suffixText,
      });
      window.getSelection()?.removeAllRanges();
      setMenu(null);
    } catch (caught) {
      onInteractionError(
        caught instanceof Error ? caught.message : "创建高亮失败。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateHighlightKind(
    highlightId: string,
    kind: HighlightKind,
  ) {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      await onUpdateKind(highlightId, kind);
      setMenu(null);
    } catch (caught) {
      onInteractionError(
        caught instanceof Error ? caught.message : "修改高亮类型失败。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteHighlight(highlightId: string) {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      await onDelete(highlightId);
      setMenu(null);
    } catch (caught) {
      onInteractionError(
        caught instanceof Error ? caught.message : "删除高亮失败。",
      );
    } finally {
      setBusy(false);
    }
  }

  const menuPortal =
    menu && typeof document !== "undefined"
      ? createPortal(
          <div
            aria-label={
              menu.mode === "create" ? "创建高亮" : "编辑已有高亮"
            }
            className={styles.floatingMenu}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            ref={menuRef}
            role="toolbar"
            style={{
              left: `${menu.position.left}px`,
              top: `${menu.position.top}px`,
            }}
          >
            {HIGHLIGHT_KIND_ORDER.map((kind) => {
              const activeKind =
                menu.mode === "create"
                  ? menu.predictedKind
                  : menu.highlight.kind;
              return (
                <button
                  aria-pressed={activeKind === kind}
                  className={`${styles.kindButton} ${styles[`kind_${kind}`]} ${
                    activeKind === kind ? styles.kindButtonActive : ""
                  }`}
                  disabled={busy}
                  key={kind}
                  onClick={() => {
                    if (menu.mode === "create") {
                      void createHighlight(kind);
                    } else {
                      void updateHighlightKind(menu.highlight.id, kind);
                    }
                  }}
                  type="button"
                >
                  {HIGHLIGHT_KIND_LABELS[kind]}
                </button>
              );
            })}
            {menu.mode === "edit" ? (
              <button
                className={styles.deleteButton}
                disabled={busy}
                onClick={() => {
                  void deleteHighlight(menu.highlight.id);
                }}
                type="button"
              >
                删除
              </button>
            ) : null}
            <button
              aria-label="关闭高亮菜单"
              className={styles.closeButton}
              disabled={busy}
              onClick={() => setMenu(null)}
              type="button"
            >
              ×
            </button>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div
        onClick={handleArticleClick}
        onKeyDown={() => {
          isTouchInteractionRef.current = false;
        }}
        onKeyUp={handleSelectionEnd}
        onMouseDown={() => {
          isTouchInteractionRef.current = false;
        }}
        onMouseUp={handleSelectionEnd}
        onTouchStart={() => {
          isTouchInteractionRef.current = true;
        }}
        onTouchEnd={() => {
          isTouchInteractionRef.current = true;
          handleSelectionEnd();
        }}
      >
        <EditorContent editor={editor} />
      </div>
      <span className={styles.srOnly}>
        文章内容版本 {articleContentVersion}
      </span>
      {menuPortal}
    </>
  );
}
