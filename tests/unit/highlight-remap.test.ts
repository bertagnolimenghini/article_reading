import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { buildReanchoredHighlights } from "../../src/modules/highlights";
import type { Highlight } from "../../src/shared/domain";
import { createArticleExtensions } from "../../src/shared/tiptap";

const schema = getSchema(createArticleExtensions());

function makeHighlight(overrides: Partial<Highlight>): Highlight {
  return {
    id: "hl-1",
    articleId: "article-1",
    kind: "word",
    from: 1,
    to: 6,
    selectedText: "alpha",
    prefixText: "",
    suffixText: "",
    articleContentVersion: 1,
    createdAt: "2026-12-30T00:00:00.000Z",
    updatedAt: "2026-12-30T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildReanchoredHighlights 编辑正文后高亮重映射", () => {
  it("原文未变动的高亮会随位置偏移更新并刷新上下文，被修改文本的高亮不强行附着", () => {
    const editedDoc = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Intro: edited beta gamma." }],
        },
      ],
    });

    // 原文假设是 "alpha beta gamma."，用户将 "alpha" 改为 "Intro: edited"
    const alphaHighlight = makeHighlight({
      id: "hl-alpha",
      from: 1,
      to: 6,
      selectedText: "alpha",
    });
    const betaHighlight = makeHighlight({
      id: "hl-beta",
      from: 7,
      to: 11,
      selectedText: "beta",
    });

    // 在新文档中："Intro: edited " 长度 14，所以 "beta" 位于 pos 15..19
    const tracked = new Map([
      ["hl-alpha", { from: 1, to: 14 }], // 文本变成了 "Intro: edited" != "alpha"
      ["hl-beta", { from: 15, to: 19 }], // 文本仍为 "beta"
    ]);

    const updates = buildReanchoredHighlights(
      editedDoc,
      [alphaHighlight, betaHighlight],
      tracked,
    );

    expect(updates).toHaveLength(1);
    expect(updates[0]).toEqual({
      id: "hl-beta",
      from: 15,
      to: 19,
      prefixText: "Intro: edited ",
      suffixText: " gamma.",
    });
  });

  it("忽略重叠或越界的映射结果", () => {
    const doc = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "hello world" }],
        },
      ],
    });

    const first = makeHighlight({ id: "hl-1", selectedText: "hello" });
    const second = makeHighlight({ id: "hl-2", selectedText: "hello" });

    const updates = buildReanchoredHighlights(
      doc,
      [first, second],
      new Map([
        ["hl-1", { from: 1, to: 6 }],
        ["hl-2", { from: 1, to: 6 }],
      ]),
    );

    expect(updates.map((item) => item.id)).toEqual(["hl-1"]);
  });
});
