export {
  classifyHighlight,
  createHighlightContext,
  hasHighlightOverlap,
  isSelectionWithinSingleTextBlock,
  rangesOverlap,
} from "./rules";
export { validateHighlightAnchor } from "./anchor";
export { buildReanchoredHighlights } from "./remap";
export type {
  HighlightAnchorFailure,
  HighlightAnchorValidation,
} from "./anchor";
export type { TrackedHighlightRange } from "./remap";
export type { TextContext } from "./rules";
