import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef } from "react";

import {
  sanitizeArticleHtml,
  tiptapJsonToPlainText,
} from "../../../modules/articles";
import { createArticleExtensions } from "../../../shared/tiptap";

interface ArticlePreviewProps {
  content: JSONContent;
  editable?: boolean;
  onChange?: (contentJson: JSONContent, plainText: string) => void;
}

export function ArticlePreview({
  content,
  editable = false,
  onChange,
}: ArticlePreviewProps) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastEmittedRef = useRef<string | null>(null);

  const editor = useEditor({
    extensions: createArticleExtensions(),
    content,
    editable,
    editorProps: {
      attributes: {
        "aria-label": editable ? "编辑文章正文" : "文章预览",
        class: "reading-document",
      },
      transformPastedHTML: (html) => sanitizeArticleHtml(html),
    },
    onUpdate: ({ editor: currentEditor }) => {
      if (!onChangeRef.current) {
        return;
      }
      const nextJson = currentEditor.getJSON();
      lastEmittedRef.current = JSON.stringify(nextJson);
      onChangeRef.current(nextJson, tiptapJsonToPlainText(nextJson));
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }
    if (editor.isEditable !== editable) {
      editor.setEditable(editable, false);
    }
  }, [editable, editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }
    const serialized = JSON.stringify(content);
    if (serialized === lastEmittedRef.current) {
      return;
    }
    if (JSON.stringify(editor.getJSON()) !== serialized) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  return <EditorContent editor={editor} />;
}
