import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { EditorContent, useEditor } from "@tiptap/react";

import type { NumberedReadingCopyHighlight } from "../../../modules/exports";
import type { Article } from "../../../shared/domain";
import { createArticleExtensions } from "../../../shared/tiptap";
import styles from "../pages/reading-copy.module.css";

const HIGHLIGHT_CLASSES = {
  word: styles.highlightWord,
  phrase: styles.highlightPhrase,
  sentence: styles.highlightSentence,
  other: styles.highlightOther,
} as const;

function createReadingCopyHighlights(
  numberedHighlights: NumberedReadingCopyHighlight[],
) {
  return Extension.create({
    name: "readingCopyHighlights",
    addProseMirrorPlugins() {
      return [
        new Plugin({
          props: {
            decorations: (state) => {
              const decorations: Decoration[] = [];

              for (const { highlight, number } of numberedHighlights) {
                decorations.push(
                  Decoration.inline(
                    highlight.from,
                    highlight.to,
                    {
                      class: `${styles.inlineHighlight} ${HIGHLIGHT_CLASSES[highlight.kind]}`,
                      "data-reading-copy-highlight": String(number),
                    },
                    {
                      inclusiveEnd: false,
                      inclusiveStart: false,
                    },
                  ),
                  Decoration.widget(
                    highlight.to,
                    () => {
                      const marker = document.createElement("sup");
                      marker.className = styles.inlineNumber ?? "";
                      marker.dataset.readingCopyNumber = String(number);

                      const link = document.createElement("a");
                      link.href = `#reading-copy-note-${number}`;
                      link.textContent = String(number);
                      link.title = `查看第 ${number} 条批注`;
                      marker.append(link);
                      return marker;
                    },
                    {
                      key: `reading-copy-number-${highlight.id}`,
                      side: 1,
                    },
                  ),
                );
              }

              return DecorationSet.create(state.doc, decorations);
            },
          },
        }),
      ];
    },
  });
}

interface ReadingCopyArticleProps {
  article: Article;
  numberedHighlights: NumberedReadingCopyHighlight[];
}

export function ReadingCopyArticle({
  article,
  numberedHighlights,
}: ReadingCopyArticleProps) {
  const highlightSignature = numberedHighlights
    .map(({ highlight, number }) =>
      [highlight.id, highlight.from, highlight.to, highlight.kind, number].join(":"),
    )
    .join("|");
  const editor = useEditor(
    {
      content: article.contentJson,
      editable: false,
      editorProps: {
        attributes: {
          "aria-label": "PDF 阅读副本正文",
          class: `${styles.articleBody} reading-document`,
        },
      },
      extensions: [
        ...createArticleExtensions(),
        createReadingCopyHighlights(numberedHighlights),
      ],
    },
    [article.id, highlightSignature],
  );

  return <EditorContent editor={editor} />;
}
