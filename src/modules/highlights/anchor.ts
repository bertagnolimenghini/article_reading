import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

import type { Highlight } from "../../shared/domain";
import { isSelectionWithinSingleTextBlock } from "./rules";

export type HighlightAnchorFailure =
  | "content-version"
  | "position"
  | "text";

export type HighlightAnchorValidation =
  | { valid: true }
  | {
      valid: false;
      failure: HighlightAnchorFailure;
      message: string;
    };

/**
 * 校验高亮是否仍精确锚定当前文章。
 *
 * 版本、同段位置和原文必须全部一致；任何一项不一致都不能渲染或定位，
 * 防止重复文本或结构变化后跳到错误位置。
 */
export function validateHighlightAnchor(
  document: ProseMirrorNode,
  articleContentVersion: number,
  highlight: Highlight,
): HighlightAnchorValidation {
  if (highlight.articleContentVersion !== articleContentVersion) {
    return {
      valid: false,
      failure: "content-version",
      message: "文章内容版本已变化",
    };
  }

  if (
    !isSelectionWithinSingleTextBlock(
      document,
      highlight.from,
      highlight.to,
    )
  ) {
    return {
      valid: false,
      failure: "position",
      message: "原文位置已失效",
    };
  }

  let actualText: string;
  try {
    actualText = document.textBetween(
      highlight.from,
      highlight.to,
      "\n",
      "\n",
    );
  } catch {
    return {
      valid: false,
      failure: "position",
      message: "原文位置已失效",
    };
  }

  if (actualText !== highlight.selectedText) {
    return {
      valid: false,
      failure: "text",
      message: "选中文字与当前原文不一致",
    };
  }

  return { valid: true };
}
