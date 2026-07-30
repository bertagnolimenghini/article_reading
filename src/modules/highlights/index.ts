export {
  classifyHighlight,
  createHighlightContext,
  hasHighlightOverlap,
  isSelectionWithinSingleTextBlock,
  rangesOverlap,
} from "./rules";
export { validateHighlightAnchor } from "./anchor";
export type {
  HighlightAnchorFailure,
  HighlightAnchorValidation,
} from "./anchor";
export type { TextContext } from "./rules";
