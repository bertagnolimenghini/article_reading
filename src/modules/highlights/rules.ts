import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

import type {
  ArticleLanguage,
  Highlight,
  HighlightKind,
} from "../../shared/domain";

export interface TextContext {
  prefixText: string;
  selectedText: string;
  suffixText: string;
}

function getSegmenterLocale(
  language: ArticleLanguage | undefined,
  input: string,
): string | undefined {
  if (language === "zh") {
    return "zh-CN";
  }
  if (language === "en") {
    return "en";
  }

  const hanCount = Array.from(input.matchAll(/\p{Script=Han}/gu)).length;
  const latinCount = Array.from(input.matchAll(/\p{Script=Latin}/gu)).length;
  if (hanCount > latinCount) {
    return "zh-CN";
  }
  if (latinCount > 0) {
    return "en";
  }
  return undefined;
}

function isSingleWord(input: string, locale: string | undefined): boolean {
  const segments = Array.from(
    new Intl.Segmenter(locale, { granularity: "word" }).segment(input),
  );

  return (
    segments.length === 1 &&
    segments[0]?.segment === input &&
    segments[0].isWordLike === true
  );
}

function isCompleteSentence(
  input: string,
  locale: string | undefined,
): boolean {
  if (!/[.!?。！？…]["'”’）】》」』]*$/u.test(input)) {
    return false;
  }

  const segments = Array.from(
    new Intl.Segmenter(locale, { granularity: "sentence" }).segment(input),
  ).filter((segment) => segment.segment.trim() !== "");

  return (
    segments.length === 1 &&
    segments[0]?.segment.trim() === input &&
    /[\p{Letter}\p{Number}]/u.test(input)
  );
}

/**
 * 将选中文字保守分类为单词、完整句子或其他片段。
 */
export function classifyHighlight(
  selectedText: string,
  language?: ArticleLanguage,
): HighlightKind {
  const normalized = selectedText.trim();
  if (normalized === "") {
    return "other";
  }

  const locale = getSegmenterLocale(language, normalized);
  if (isSingleWord(normalized, locale)) {
    return "word";
  }
  if (isCompleteSentence(normalized, locale)) {
    return "sentence";
  }
  return "other";
}

/**
 * 判断两个 ProseMirror 半开区间是否重叠；相邻区间不算重叠。
 */
export function rangesOverlap(
  firstFrom: number,
  firstTo: number,
  secondFrom: number,
  secondTo: number,
): boolean {
  if (
    !Number.isInteger(firstFrom) ||
    !Number.isInteger(firstTo) ||
    !Number.isInteger(secondFrom) ||
    !Number.isInteger(secondTo) ||
    firstFrom >= firstTo ||
    secondFrom >= secondTo
  ) {
    return false;
  }

  return firstFrom < secondTo && secondFrom < firstTo;
}

/**
 * 检查候选范围是否与同一文章内的既有高亮重叠。
 */
export function hasHighlightOverlap(
  articleId: string,
  from: number,
  to: number,
  highlights: readonly Highlight[],
  excludedHighlightId?: string,
): boolean {
  return highlights.some(
    (highlight) =>
      highlight.articleId === articleId &&
      highlight.id !== excludedHighlightId &&
      rangesOverlap(from, to, highlight.from, highlight.to),
  );
}

/**
 * 验证选区两端是否位于同一个文本块，允许跨行内标记或硬换行。
 */
export function isSelectionWithinSingleTextBlock(
  document: ProseMirrorNode,
  from: number,
  to: number,
): boolean {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from >= to ||
    from < 0 ||
    to > document.content.size
  ) {
    return false;
  }

  try {
    const start = document.resolve(from);
    const end = document.resolve(to);
    return start.sameParent(end) && start.parent.isTextblock;
  } catch {
    return false;
  }
}

function takeFirstCodePoints(input: string, length: number): string {
  return Array.from(input).slice(0, length).join("");
}

function takeLastCodePoints(input: string, length: number): string {
  if (length === 0) {
    return "";
  }
  return Array.from(input).slice(-length).join("");
}

/**
 * 从选区前后文本生成用于显示和校验的固定长度上下文。
 */
export function createHighlightContext(
  textBefore: string,
  selectedText: string,
  textAfter: string,
  contextLength?: number,
): TextContext;
export function createHighlightContext(
  document: ProseMirrorNode,
  from: number,
  to: number,
  contextLength?: number,
): TextContext;
export function createHighlightContext(
  source: string | ProseMirrorNode,
  selectedTextOrFrom: string | number,
  textAfterOrTo: string | number,
  requestedContextLength = 32,
): TextContext {
  if (
    !Number.isInteger(requestedContextLength) ||
    requestedContextLength < 0
  ) {
    throw new RangeError("上下文长度必须是非负整数");
  }

  if (typeof source !== "string") {
    if (
      typeof selectedTextOrFrom !== "number" ||
      typeof textAfterOrTo !== "number" ||
      selectedTextOrFrom < 0 ||
      selectedTextOrFrom >= textAfterOrTo ||
      textAfterOrTo > source.content.size
    ) {
      throw new RangeError("高亮位置超出文章范围");
    }

    const textBefore = source.textBetween(
      0,
      selectedTextOrFrom,
      "\n",
      "\n",
    );
    const selectedText = source.textBetween(
      selectedTextOrFrom,
      textAfterOrTo,
      "\n",
      "\n",
    );
    const textAfter = source.textBetween(
      textAfterOrTo,
      source.content.size,
      "\n",
      "\n",
    );

    return {
      prefixText: takeLastCodePoints(
        textBefore,
        requestedContextLength,
      ),
      selectedText,
      suffixText: takeFirstCodePoints(
        textAfter,
        requestedContextLength,
      ),
    };
  }

  if (
    typeof selectedTextOrFrom !== "string" ||
    typeof textAfterOrTo !== "string"
  ) {
    throw new TypeError("文本上下文参数类型不正确");
  }

  return {
    prefixText: takeLastCodePoints(source, requestedContextLength),
    selectedText: selectedTextOrFrom,
    suffixText: takeFirstCodePoints(
      textAfterOrTo,
      requestedContextLength,
    ),
  };
}
