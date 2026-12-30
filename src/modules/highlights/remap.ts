import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

import type { Highlight, HighlightReanchorUpdate } from "../../shared/domain";
import {
  createHighlightContext,
  isSelectionWithinSingleTextBlock,
  rangesOverlap,
} from "./rules";

export interface TrackedHighlightRange {
  from: number;
  to: number;
}

/**
 * 根据编辑器事务映射后的新位置，计算编辑正文后仍精确匹配原文的高亮锚点更新。
 *
 * 未能精确匹配原文的高亮不会包含在返回值中，由存储层保留旧版本号并标记为“已失效”，
 * 以保护用户既有批注且不附着到猜测位置。
 */
export function buildReanchoredHighlights(
  document: ProseMirrorNode,
  highlights: readonly Highlight[],
  trackedRanges: ReadonlyMap<string, TrackedHighlightRange>,
): HighlightReanchorUpdate[] {
  const accepted: HighlightReanchorUpdate[] = [];

  for (const highlight of highlights) {
    const tracked = trackedRanges.get(highlight.id);
    if (!tracked) {
      continue;
    }

    const { from, to } = tracked;
    if (!isSelectionWithinSingleTextBlock(document, from, to)) {
      continue;
    }

    let actualText: string;
    try {
      actualText = document.textBetween(from, to, "\n", "\n");
    } catch {
      continue;
    }

    if (actualText !== highlight.selectedText) {
      continue;
    }

    const overlapsAccepted = accepted.some((candidate) =>
      rangesOverlap(from, to, candidate.from, candidate.to),
    );
    if (overlapsAccepted) {
      continue;
    }

    const context = createHighlightContext(document, from, to);
    accepted.push({
      id: highlight.id,
      from,
      to,
      prefixText: context.prefixText,
      suffixText: context.suffixText,
    });
  }

  return accepted;
}
