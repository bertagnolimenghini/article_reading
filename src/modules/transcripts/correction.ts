import type { TranscriptCorrection } from "./types";

/** AI 校对后与原段落的最低词级相似度，低于该值视为改写而拒绝。 */
export const MIN_CORRECTION_SIMILARITY = 0.75;
/** 每次发送给 AI 的最大字符数，长文稿拆分为多次请求。 */
export const MAX_CORRECTION_CHUNK_CHARACTERS = 6_000;
const MAX_DIFF_CELLS = 4_000_000;

export interface ParagraphChunk {
  start: number;
  paragraphs: string[];
}

export interface CorrectionMergeResult {
  paragraphs: string[];
  corrections: TranscriptCorrection[];
  rejectedParagraphs: number;
}

const TOKEN_PATTERN = /\p{Script=Han}|[^\s\p{Script=Han}]+/gu;

function tokenize(text: string): string[] {
  return text.match(TOKEN_PATTERN) ?? [];
}

function tokenKey(token: string): string {
  const key = token
    .toLowerCase()
    .replace(/[’‘]/gu, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  return key || token;
}

/**
 * 按字符数把段落分组，单段超过上限时独立成组，不拆分段落。
 */
export function chunkParagraphs(
  paragraphs: string[],
  maxCharacters = MAX_CORRECTION_CHUNK_CHARACTERS,
): ParagraphChunk[] {
  const chunks: ParagraphChunk[] = [];
  let current: ParagraphChunk | null = null;
  let currentLength = 0;

  paragraphs.forEach((paragraph, index) => {
    if (
      current === null ||
      (current.paragraphs.length > 0 &&
        currentLength + paragraph.length > maxCharacters)
    ) {
      current = { start: index, paragraphs: [] };
      chunks.push(current);
      currentLength = 0;
    }

    current.paragraphs.push(paragraph);
    currentLength += paragraph.length;
  });

  return chunks;
}

type DiffOperation =
  | { type: "equal"; from: string; to: string }
  | { type: "remove"; from: string }
  | { type: "add"; to: string };

function diffTokens(source: string[], target: string[]): DiffOperation[] | null {
  const rows = source.length;
  const columns = target.length;
  if ((rows + 1) * (columns + 1) > MAX_DIFF_CELLS) {
    return null;
  }

  const sourceKeys = source.map(tokenKey);
  const targetKeys = target.map(tokenKey);
  const width = columns + 1;
  const table = new Uint32Array((rows + 1) * width);

  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      table[row * width + column] =
        sourceKeys[row] === targetKeys[column]
          ? (table[(row + 1) * width + column + 1] ?? 0) + 1
          : Math.max(
              table[(row + 1) * width + column] ?? 0,
              table[row * width + column + 1] ?? 0,
            );
    }
  }

  const operations: DiffOperation[] = [];
  let row = 0;
  let column = 0;
  while (row < rows && column < columns) {
    if (sourceKeys[row] === targetKeys[column]) {
      operations.push({
        type: "equal",
        from: source[row] ?? "",
        to: target[column] ?? "",
      });
      row += 1;
      column += 1;
    } else if (
      (table[(row + 1) * width + column] ?? 0) >=
      (table[row * width + column + 1] ?? 0)
    ) {
      operations.push({ type: "remove", from: source[row] ?? "" });
      row += 1;
    } else {
      operations.push({ type: "add", to: target[column] ?? "" });
      column += 1;
    }
  }
  while (row < rows) {
    operations.push({ type: "remove", from: source[row] ?? "" });
    row += 1;
  }
  while (column < columns) {
    operations.push({ type: "add", to: target[column] ?? "" });
    column += 1;
  }

  return operations;
}

function joinTokens(tokens: string[]): string {
  if (tokens.length === 0) {
    return "";
  }
  let output = tokens[0] ?? "";
  for (let index = 1; index < tokens.length; index += 1) {
    const prev = tokens[index - 1] ?? "";
    const curr = tokens[index] ?? "";
    const bothHan = /^\p{Script=Han}$/u.test(prev) && /^\p{Script=Han}$/u.test(curr);
    output += bothHan ? curr : ` ${curr}`;
  }
  return output;
}

function stripEdgePunctuation(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

/**
 * 比较两段文字，返回词级相似度（0–1）和被替换、删除或补入的单词。
 *
 * 只比较去掉首尾标点后的小写词形，因此仅大小写或标点变化不计为修正。
 */
export function compareTranscriptText(
  original: string,
  corrected: string,
): {
  similarity: number;
  corrections: TranscriptCorrection[];
  equalCount: number;
  sourceCount: number;
  editedTokens: number;
} {
  const source = tokenize(original);
  const target = tokenize(corrected);
  if (source.length === 0 && target.length === 0) {
    return {
      similarity: 1,
      corrections: [],
      equalCount: 0,
      sourceCount: 0,
      editedTokens: 0,
    };
  }

  const operations = diffTokens(source, target);
  if (!operations) {
    return {
      similarity: 0,
      corrections: [],
      equalCount: 0,
      sourceCount: source.length,
      editedTokens: source.length + target.length,
    };
  }

  const corrections: TranscriptCorrection[] = [];
  let equalCount = 0;
  let splitMergeCredits = 0;
  let editedTokens = 0;
  let removed: string[] = [];
  let added: string[] = [];

  const flush = () => {
    if (removed.length > 0 || added.length > 0) {
      const from = stripEdgePunctuation(joinTokens(removed));
      const to = stripEdgePunctuation(joinTokens(added));
      const isPureSplitMerge =
        from.length > 0 &&
        from.replace(/\s+/gu, "").toLowerCase() ===
          to.replace(/\s+/gu, "").toLowerCase();

      if (isPureSplitMerge) {
        // 纯断词/合词（如 "net work" -> "network"）字母完全一致，不应被误判为改写
        splitMergeCredits += (removed.length + added.length) / 2;
      } else {
        editedTokens += Math.max(removed.length, added.length);
      }

      corrections.push({ from, to });
    }
    removed = [];
    added = [];
  };

  for (const operation of operations) {
    if (operation.type === "equal") {
      equalCount += 1;
      flush();
    } else if (operation.type === "remove") {
      removed.push(operation.from);
    } else {
      added.push(operation.to);
    }
  }
  flush();

  return {
    similarity:
      (2 * (equalCount + splitMergeCredits)) / (source.length + target.length),
    corrections,
    equalCount,
    sourceCount: source.length,
    editedTokens,
  };
}

function isAcceptableCorrection(
  comparison: ReturnType<typeof compareTranscriptText>,
): boolean {
  if (comparison.similarity >= MIN_CORRECTION_SIMILARITY) {
    return true;
  }

  // 短段落（例如 3–6 个词）修正 1–2 个识别错误时词级相似度会低于 0.75，
  // 只要保留了至少一半原词且修改词数不超过 2，仍视为局部纠错而非改写。
  return (
    comparison.editedTokens <= 2 &&
    comparison.equalCount >= Math.ceil(comparison.sourceCount / 2)
  );
}

/**
 * 合并 AI 校对结果：逐段校验相似度，拒绝被大幅改写或为空的段落。
 */
export function mergeCorrectedParagraphs(
  original: string[],
  corrected: string[],
): CorrectionMergeResult {
  if (corrected.length !== original.length) {
    return {
      paragraphs: [...original],
      corrections: [],
      rejectedParagraphs: original.length,
    };
  }

  const paragraphs: string[] = [];
  const corrections: TranscriptCorrection[] = [];
  let rejectedParagraphs = 0;

  original.forEach((source, index) => {
    const candidate = (corrected[index] ?? "").replace(/\s+/gu, " ").trim();
    if (!/[\p{L}\p{N}]/u.test(candidate)) {
      rejectedParagraphs += 1;
      paragraphs.push(source);
      return;
    }

    const comparison = compareTranscriptText(source, candidate);
    if (!isAcceptableCorrection(comparison)) {
      rejectedParagraphs += 1;
      paragraphs.push(source);
      return;
    }

    paragraphs.push(candidate);
    corrections.push(...comparison.corrections);
  });

  return { paragraphs, corrections, rejectedParagraphs };
}
