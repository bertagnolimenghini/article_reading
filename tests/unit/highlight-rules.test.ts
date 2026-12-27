import { Schema } from "@tiptap/pm/model";

import {
  classifyHighlight,
  createHighlightContext,
  hasHighlightOverlap,
  isSelectionWithinSingleTextBlock,
  rangesOverlap,
  validateHighlightAnchor,
} from "../../src/modules/highlights";
import type { Highlight } from "../../src/shared/domain";

function makeHighlight(
  id: string,
  articleId: string,
  from: number,
  to: number,
): Highlight {
  return {
    id,
    articleId,
    kind: "word",
    from,
    to,
    selectedText: "text",
    prefixText: "",
    suffixText: "",
    articleContentVersion: 1,
    createdAt: "2026-07-30T00:00:00.000Z",
    updatedAt: "2026-07-30T00:00:00.000Z",
  };
}

describe("高亮分类", () => {
  it.each([
    ["article", "en", "word"],
    ["学习", "zh", "word"],
    ["This is a sentence.", "en", "sentence"],
    ["这是一个句子。", "zh", "sentence"],
    ["two words", "en", "other"],
    ["没有结束标点的句子", "zh", "other"],
    ["!?", "en", "other"],
  ] as const)("将 %s 分类为 %s", (text, language, expected) => {
    expect(classifyHighlight(text, language)).toBe(expected);
  });
});

describe("高亮范围规则", () => {
  it("拒绝重叠范围并允许相邻范围", () => {
    expect(rangesOverlap(2, 6, 4, 8)).toBe(true);
    expect(rangesOverlap(2, 6, 2, 6)).toBe(true);
    expect(rangesOverlap(2, 6, 6, 9)).toBe(false);
    expect(rangesOverlap(2, 6, 0, 2)).toBe(false);
    expect(rangesOverlap(4, 4, 4, 8)).toBe(false);
  });

  it("只检查同一篇文章并支持排除正在修改的记录", () => {
    const highlights = [
      makeHighlight("h-1", "article-1", 2, 6),
      makeHighlight("h-2", "article-2", 2, 6),
    ];

    expect(hasHighlightOverlap("article-1", 4, 7, highlights)).toBe(true);
    expect(hasHighlightOverlap("article-1", 6, 8, highlights)).toBe(false);
    expect(
      hasHighlightOverlap("article-1", 2, 6, highlights, "h-1"),
    ).toBe(false);
  });

  it("只接受同一个文本块中的非空选区", () => {
    const schema = new Schema({
      nodes: {
        doc: { content: "block+" },
        paragraph: { content: "inline*", group: "block" },
        text: { group: "inline" },
      },
    });
    const document = schema.node("doc", null, [
      schema.node("paragraph", null, schema.text("alpha")),
      schema.node("paragraph", null, schema.text("beta")),
    ]);

    expect(isSelectionWithinSingleTextBlock(document, 1, 5)).toBe(true);
    expect(isSelectionWithinSingleTextBlock(document, 1, 9)).toBe(false);
    expect(isSelectionWithinSingleTextBlock(document, 3, 3)).toBe(false);

    expect(createHighlightContext(document, 1, 6, 2)).toEqual({
      prefixText: "",
      selectedText: "alpha",
      suffixText: "\nb",
    });
  });

  it("按 Unicode 字符截取上下文且不拆分 emoji", () => {
    expect(
      createHighlightContext("甲乙😀丁", "目标", "😀一二三", 3),
    ).toEqual({
      prefixText: "乙😀丁",
      selectedText: "目标",
      suffixText: "😀一二",
    });
    expect(() => createHighlightContext("", "目标", "", -1)).toThrow(
      RangeError,
    );
    expect(createHighlightContext("前文", "目标", "后文", 0)).toEqual({
      prefixText: "",
      selectedText: "目标",
      suffixText: "",
    });
  });
});

describe("高亮锚点校验", () => {
  const schema = new Schema({
    nodes: {
      doc: { content: "block+" },
      paragraph: { content: "inline*", group: "block" },
      text: { group: "inline" },
    },
  });
  const document = schema.node("doc", null, [
    schema.node("paragraph", null, schema.text("alpha beta")),
    schema.node("paragraph", null, schema.text("alpha")),
  ]);

  it("要求内容版本、同段位置和精确文本全部一致", () => {
    const valid = makeHighlight("h-valid", "article-1", 1, 6);
    valid.selectedText = "alpha";

    expect(validateHighlightAnchor(document, 1, valid)).toEqual({
      valid: true,
    });
    expect(validateHighlightAnchor(document, 2, valid)).toMatchObject({
      valid: false,
      failure: "content-version",
    });
    expect(
      validateHighlightAnchor(document, 1, {
        ...valid,
        selectedText: "Alpha",
      }),
    ).toMatchObject({
      valid: false,
      failure: "text",
    });
    expect(
      validateHighlightAnchor(document, 1, {
        ...valid,
        from: 1,
        to: document.content.size,
      }),
    ).toMatchObject({
      valid: false,
      failure: "position",
    });
  });

  it("重复文本必须仍与保存的精确位置对应", () => {
    const first = makeHighlight("h-first", "article-1", 1, 6);
    first.selectedText = "alpha";
    const second = makeHighlight("h-second", "article-1", 13, 18);
    second.selectedText = "alpha";

    expect(validateHighlightAnchor(document, 1, first)).toEqual({
      valid: true,
    });
    expect(validateHighlightAnchor(document, 1, second)).toEqual({
      valid: true,
    });
  });
});
