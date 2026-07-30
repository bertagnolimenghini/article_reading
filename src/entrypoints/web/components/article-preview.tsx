import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";

import { createArticleExtensions } from "../../../shared/tiptap";

interface ArticlePreviewProps {
  content: JSONContent;
}

export function ArticlePreview({ content }: ArticlePreviewProps) {
  const editor = useEditor({
    extensions: createArticleExtensions(),
    content,
    editable: false,
    editorProps: {
      attributes: {
        class: "reading-document",
      },
    },
  });

  useEffect(() => {
    if (editor && JSON.stringify(editor.getJSON()) !== JSON.stringify(content)) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  return <EditorContent editor={editor} />;
}
