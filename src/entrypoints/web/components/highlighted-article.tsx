import { Extension, type JSONContent } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";

import { setNativeSelectionMenuSuppressed } from "../../../integrations/native/selection-menu";
import {
  sanitizeArticleHtml,
  tiptapJsonToPlainText,
} from "../../../modules/articles";
import {
  buildReanchoredHighlights,
  classifyHighlight,
  createHighlightContext,
  validateHighlightAnchor,
  type TrackedHighlightRange,
} from "../../../modules/highlights";
import { HIGHLIGHT_KIND_LABELS, HIGHLIGHT_KIND_ORDER } from "../../../shared/constants";
import type {
  ArticleContentUpdateInput,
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
  disabled?: boolean;
}

function buildDecorations(
  document: ProseMirrorNode,
  highlights: Highlight[],
  articleContentVersion: number,
  disabled = false,
) {
  if (disabled) {
    return DecorationSet.create(document, []);
  }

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
                meta.disabled,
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
  placement: "above" | "below";
}

interface CreateMenuState {
  mode: "create";
  position: MenuPosition;
  dockBottom: boolean;
  from: number;
  to: number;
  selectedText: string;
  predictedKind: HighlightKind;
}

interface EditMenuState {
  mode: "edit";
  position: MenuPosition;
  dockBottom: boolean;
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
  editingContent?: boolean;
  onSaveContent?: (input: ArticleContentUpdateInput) => Promise<void>;
  onCancelEditContent?: () => void;
  onCreate: (request: CreateHighlightRequest) => Promise<void>;
  onDelete: (highlightId: string) => Promise<void>;
  onUpdateKind: (
    highlightId: string,
    kind: HighlightKind,
  ) => Promise<void>;
  onInteractionError: (message: string) => void;
}

function getRangePosition(rect: DOMRect): MenuPosition {
  const placeBelow = rect.top < 72 && rect.bottom + 64 < window.innerHeight;
  return {
    left: Math.max(
      180,
      Math.min(window.innerWidth - 180, rect.left + rect.width / 2),
    ),
    top: placeBelow
      ? Math.min(window.innerHeight - 60, rect.bottom + 12)
      : Math.max(12, rect.top - 12),
    placement: placeBelow ? "below" : "above",
  };
}

function shouldDockMenuAtBottom(isTouchInteraction: boolean): boolean {
  if (isTouchInteraction) {
    return true;
  }
  if (typeof window === "undefined") {
    return false;
  }
  if (window.innerWidth <= 760) {
    return true;
  }
  try {
    return window.matchMedia?.("(pointer: coarse)")?.matches === true;
  } catch {
    return false;
  }
}

function isEditableDomElement(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  const tag = element.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return element.isContentEditable;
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
  editingContent = false,
  onSaveContent,
  onCancelEditContent,
  onCreate,
  onDelete,
  onUpdateKind,
  onInteractionError,
}: HighlightedArticleProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingContent, setSavingContent] = useState(false);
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
        transformPastedHTML: (html) => sanitizeArticleHtml(html),
      },
    },
    [articleId],
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const lastScrolledHighlightIdRef = useRef<string | null>(null);
  const isTouchInteractionRef = useRef(false);
  const interactingWithMenuRef = useRef(false);
  const selectionDebounceTimerRef = useRef<number | null>(null);
  const trackedRangesRef = useRef<Map<string, TrackedHighlightRange>>(
    new Map(),
  );
  const syncedContentVersionRef = useRef(articleContentVersion);

  useEffect(() => {
    syncedContentVersionRef.current = articleContentVersion;
  }, [articleId]);

  useEffect(() => {
    if (!targetHighlightId) {
      lastScrolledHighlightIdRef.current = null;
    }
  }, [targetHighlightId]);

  const highlightsById = useMemo(
    () => new Map(highlights.map((highlight) => [highlight.id, highlight])),
    [highlights],
  );

  // 阅读模式下通知 Android WebView 隐藏系统浮动复制/分享栏，避免遮挡高亮菜单；
  // 当进入正文编辑、点击输入框/批注框或离开阅读页时立即恢复系统菜单。
  useEffect(() => {
    if (editingContent) {
      setNativeSelectionMenuSuppressed(false);
      return;
    }

    const syncSuppression = () => {
      const active = document.activeElement;
      setNativeSelectionMenuSuppressed(!isEditableDomElement(active));
    };

    syncSuppression();
    document.addEventListener("focusin", syncSuppression);
    document.addEventListener("focusout", syncSuppression);
    return () => {
      document.removeEventListener("focusin", syncSuppression);
      document.removeEventListener("focusout", syncSuppression);
      setNativeSelectionMenuSuppressed(false);
    };
  }, [editingContent]);

  // 切换正文键盘编辑模式，并在编辑期间跟踪已有高亮的新位置
  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }

    if (editingContent) {
      const nextTracked = new Map<string, TrackedHighlightRange>();
      for (const highlight of highlights) {
        if (
          validateHighlightAnchor(
            editor.state.doc,
            articleContentVersion,
            highlight,
          ).valid
        ) {
          nextTracked.set(highlight.id, {
            from: highlight.from,
            to: highlight.to,
          });
        }
      }
      trackedRangesRef.current = nextTracked;
      setMenu(null);
      editor.setEditable(true, false);
      editor.view.dom.setAttribute("aria-label", "编辑文章正文");
      const frame = window.requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          editor.commands.focus("start");
        }
      });
      return () => {
        window.cancelAnimationFrame(frame);
      };
    }

    editor.setEditable(false, false);
    editor.view.dom.setAttribute("aria-label", "只读文章正文");
  }, [articleContentVersion, editingContent, editor]);

  // 正文编辑期间随每次输入映射高亮位置
  useEffect(() => {
    if (!editor || editor.isDestroyed || !editingContent) {
      return;
    }

    const handleTransaction = ({
      transaction,
    }: {
      transaction: {
        docChanged: boolean;
        mapping: { map: (pos: number, assoc?: number) => number };
      };
    }) => {
      if (!transaction.docChanged) {
        return;
      }

      const nextMap = new Map<string, TrackedHighlightRange>();
      trackedRangesRef.current.forEach((range, id) => {
        const nextFrom = transaction.mapping.map(range.from, 1);
        const nextTo = transaction.mapping.map(range.to, -1);
        if (nextFrom < nextTo) {
          nextMap.set(id, { from: nextFrom, to: nextTo });
        }
      });
      trackedRangesRef.current = nextMap;
    };

    editor.on("transaction", handleTransaction);
    return () => {
      editor.off("transaction", handleTransaction);
    };
  }, [editingContent, editor]);

  // 外部内容版本变化（保存完成或刷新恢复）时同步编辑器文档
  useEffect(() => {
    if (!editor || editor.isDestroyed || editingContent) {
      return;
    }
    if (syncedContentVersionRef.current !== articleContentVersion) {
      syncedContentVersionRef.current = articleContentVersion;
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [articleContentVersion, content, editingContent, editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }

    const transaction = editor.state.tr.setMeta(highlightDecorationKey, {
      highlights,
      articleContentVersion,
      disabled: editingContent,
    } satisfies HighlightDecorationMeta);
    editor.view.dispatch(transaction);
  }, [articleContentVersion, editingContent, editor, highlights]);

  const handleSaveEditedContent = useCallback(async () => {
    if (!editor || !onSaveContent || savingContent) {
      return;
    }

    const nextJson = editor.getJSON();
    const nextPlainText = tiptapJsonToPlainText(nextJson);
    if (!nextPlainText.trim()) {
      onInteractionError("正文内容不能为空。");
      return;
    }

    const highlightUpdates = buildReanchoredHighlights(
      editor.state.doc,
      highlights,
      trackedRangesRef.current,
    );

    setSavingContent(true);
    try {
      await onSaveContent({
        contentJson: nextJson,
        plainText: nextPlainText,
        highlightUpdates,
      });
    } catch (caught) {
      onInteractionError(
        caught instanceof Error ? caught.message : "保存正文失败。",
      );
    } finally {
      setSavingContent(false);
    }
  }, [editor, highlights, onInteractionError, onSaveContent, savingContent]);

  const handleCancelEdit = useCallback(() => {
    if (savingContent) {
      return;
    }
    if (editor && !editor.isDestroyed) {
      editor.commands.setContent(content, { emitUpdate: false });
      editor.setEditable(false, false);
    }
    onCancelEditContent?.();
  }, [content, editor, onCancelEditContent, savingContent]);

  // 编辑模式下支持 Ctrl/Cmd + S 快捷保存
  useEffect(() => {
    if (!editingContent) {
      return;
    }
    function handleSaveShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSaveEditedContent();
      }
    }

    window.addEventListener("keydown", handleSaveShortcut);
    return () => {
      window.removeEventListener("keydown", handleSaveShortcut);
    };
  }, [editingContent, handleSaveEditedContent]);

  useEffect(() => {
    if (!editor || !targetHighlightId || editingContent) {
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
    editingContent,
    editor,
    highlightsById,
    highlightsReady,
    onInteractionError,
    targetHighlightId,
  ]);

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
    function resetMenuInteraction() {
      if (!interactingWithMenuRef.current) {
        return;
      }
      window.setTimeout(() => {
        interactingWithMenuRef.current = false;
      }, 0);
    }

    window.addEventListener("pointerup", resetMenuInteraction);
    window.addEventListener("pointercancel", resetMenuInteraction);
    window.addEventListener("mouseup", resetMenuInteraction);
    return () => {
      window.removeEventListener("pointerup", resetMenuInteraction);
      window.removeEventListener("pointercancel", resetMenuInteraction);
      window.removeEventListener("mouseup", resetMenuInteraction);
    };
  }, []);

  useEffect(() => {
    if (!menu) {
      return;
    }

    // 在触摸交互（如手机/平板长按选词）下不主动将焦点移到菜单按钮，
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

  const handleSelectionEnd = useCallback(() => {
    if (!editor || editingContent) {
      return;
    }

    const selection = getSelectionPositions(editor.view);
    if (!selection) {
      if (!interactingWithMenuRef.current) {
        setMenu((current) => (current?.mode === "create" ? null : current));
      }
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
      dockBottom: shouldDockMenuAtBottom(isTouchInteractionRef.current),
      from: selection.from,
      to: selection.to,
      selectedText: selection.selectedText,
      predictedKind: classifyHighlight(selection.selectedText, language),
    });
  }, [editingContent, editor, highlights, language, onInteractionError]);

  useEffect(() => {
    function handleSelectionChange() {
      if (!editor || editor.isDestroyed || editingContent) {
        return;
      }

      if (interactingWithMenuRef.current) {
        return;
      }

      const selection = window.getSelection();
      const collapsedOrEmpty =
        !selection || selection.rangeCount === 0 || selection.isCollapsed;

      if (collapsedOrEmpty) {
        if (selectionDebounceTimerRef.current !== null) {
          window.clearTimeout(selectionDebounceTimerRef.current);
          selectionDebounceTimerRef.current = null;
        }
        setMenu((current) => (current?.mode === "create" ? null : current));
        return;
      }

      const range = selection.getRangeAt(0);
      if (
        !editor.view.dom.contains(range.startContainer) ||
        !editor.view.dom.contains(range.endContainer)
      ) {
        if (selectionDebounceTimerRef.current !== null) {
          window.clearTimeout(selectionDebounceTimerRef.current);
          selectionDebounceTimerRef.current = null;
        }
        setMenu((current) => (current?.mode === "create" ? null : current));
        return;
      }

      if (selectionDebounceTimerRef.current !== null) {
        window.clearTimeout(selectionDebounceTimerRef.current);
      }
      selectionDebounceTimerRef.current = window.setTimeout(() => {
        selectionDebounceTimerRef.current = null;
        handleSelectionEnd();
      }, 160);
    }

    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      if (selectionDebounceTimerRef.current !== null) {
        window.clearTimeout(selectionDebounceTimerRef.current);
        selectionDebounceTimerRef.current = null;
      }
    };
  }, [editingContent, editor, handleSelectionEnd]);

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
        if (menu.mode === "edit" && !target.closest("[data-highlight-id]")) {
          setMenu(null);
        }
        return;
      }

      setMenu(null);
    }

    window.addEventListener("pointerdown", handlePointerDownOutside);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDownOutside);
    };
  }, [editor, menu]);

  function handleArticleClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (editingContent || !editor) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const highlightElement = target.closest<HTMLElement>("[data-highlight-id]");
    const highlightId = highlightElement?.dataset.highlightId;
    if (!highlightId || !highlightElement) {
      if (!getSelectionPositions(editor.view)) {
        setMenu(null);
      }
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
      dockBottom: shouldDockMenuAtBottom(isTouchInteractionRef.current),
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

  const menuClassName = menu
    ? [
        styles.floatingMenu,
        menu.dockBottom ? styles.floatingMenuDocked : "",
        !menu.dockBottom && menu.position.placement === "below"
          ? styles.floatingMenuBelow
          : "",
      ]
        .filter(Boolean)
        .join(" ")
    : styles.floatingMenu;

  const menuPortal =
    menu && typeof document !== "undefined"
      ? createPortal(
          <div
            aria-label={
              menu.mode === "create" ? "创建高亮" : "编辑已有高亮"
            }
            className={menuClassName}
            onMouseDown={(e) => {
              interactingWithMenuRef.current = true;
              e.preventDefault();
              e.stopPropagation();
            }}
            onPointerDown={(e) => {
              interactingWithMenuRef.current = true;
              e.stopPropagation();
            }}
            onTouchStart={(e) => {
              interactingWithMenuRef.current = true;
              e.stopPropagation();
            }}
            ref={menuRef}
            role="toolbar"
            style={
              menu.dockBottom
                ? undefined
                : {
                    left: `${menu.position.left}px`,
                    top: `${menu.position.top}px`,
                  }
            }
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
      {editingContent ? (
        <div className={styles.editToolbar} role="region" aria-label="正文编辑工具栏">
          <span className={styles.editStatus}>正在编辑正文</span>
          <div className={styles.editToolbarActions}>
            <button
              className="button button--ghost"
              disabled={savingContent}
              onClick={handleCancelEdit}
              type="button"
            >
              取消
            </button>
            <button
              className="button button--primary"
              disabled={savingContent}
              onClick={() => {
                void handleSaveEditedContent();
              }}
              type="button"
            >
              {savingContent ? "保存中…" : "保存正文"}
            </button>
          </div>
        </div>
      ) : null}
      <div
        className={editingContent ? styles.editableSurface : undefined}
        onClick={handleArticleClick}
        onContextMenu={(event) => {
          if (!editingContent && isTouchInteractionRef.current) {
            event.preventDefault();
          }
        }}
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
