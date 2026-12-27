/**
 * 批量导入单词解析模块
 *
 * 支持两种格式：
 *
 * 1. JSON 数组格式：
 *    [
 *      { "word": "serendipity", "meaning": "意外发现好事的能力", "phonetic": "ˌserənˈdɪpɪti", "sourceSentence": "..." },
 *      { "word": "ephemeral", "meaning": "短暂的" }
 *    ]
 *    其中 phonetic 与 sourceSentence 为可选字段。
 *
 * 2. 文本格式（每行一个单词）：
 *    word | meaning | phonetic（可选）
 *    或用 Tab 分隔：word\tmeaning\tphonetic（可选）
 *    空行与以 # 开头的行自动跳过。
 */

export interface BulkImportEntry {
  word: string;
  meaning: string;
  phonetic?: string;
  sourceSentence?: string;
}

export interface BulkImportParseResult {
  entries: BulkImportEntry[];
  /** 解析过程中发现的非致命问题行（行号从 1 开始）*/
  skippedLines: Array<{ lineNumber: number; reason: string; raw: string }>;
  format: "json" | "text";
}

export class BulkImportParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BulkImportParseError";
  }
}

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}

/**
 * 尝试解析 JSON 格式。若输入不像 JSON（不以 [ 开头）则返回 null。
 */
function tryParseJson(raw: string): BulkImportParseResult | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[")) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    throw new BulkImportParseError(
      `JSON 格式解析失败：${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!Array.isArray(parsed)) {
    throw new BulkImportParseError("JSON 格式必须是数组（以 [ 开头、以 ] 结尾）");
  }

  const entries: BulkImportEntry[] = [];
  const skippedLines: BulkImportParseResult["skippedLines"] = [];

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      skippedLines.push({
        lineNumber: i + 1,
        reason: "数组元素必须是对象",
        raw: JSON.stringify(item),
      });
      continue;
    }

    const obj = item as Record<string, unknown>;
    const word = typeof obj.word === "string" ? normalizeWord(obj.word) : "";
    const meaning =
      typeof obj.meaning === "string" ? obj.meaning.trim() : "";

    if (!word) {
      skippedLines.push({
        lineNumber: i + 1,
        reason: "缺少 word 字段或 word 为空",
        raw: JSON.stringify(item),
      });
      continue;
    }
    if (!meaning) {
      skippedLines.push({
        lineNumber: i + 1,
        reason: "缺少 meaning 字段或 meaning 为空",
        raw: JSON.stringify(item),
      });
      continue;
    }

    const entry: BulkImportEntry = { word, meaning };
    if (typeof obj.phonetic === "string" && obj.phonetic.trim()) {
      entry.phonetic = cleanPhonetic(obj.phonetic);
    }
    if (typeof obj.sourceSentence === "string" && obj.sourceSentence.trim()) {
      entry.sourceSentence = obj.sourceSentence.trim();
    }
    entries.push(entry);
  }

  return { entries, skippedLines, format: "json" };
}

function cleanPhonetic(raw: string): string {
  // 剥离首尾常见的 [ ] 或 / / 符号，避免在 UI 展示时产生双重中括号 [[...]]
  return raw.replace(/^[\[/]+|[\]/]+$/g, "").trim();
}

/**
 * 解析文本格式（每行 word | meaning | phonetic）。
 */
function parseText(raw: string): BulkImportParseResult {
  const lines = raw.split(/\r?\n/);
  const entries: BulkImportEntry[] = [];
  const skippedLines: BulkImportParseResult["skippedLines"] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const lineNumber = i + 1;
    const trimmed = line.trim();

    // 跳过空行和注释行
    if (!trimmed || trimmed.startsWith("#")) continue;

    // 兼容全角中文竖线 ｜
    const normalizedLine = trimmed.replace(/[\uff5c]/g, "|");

    // 支持 Tab 或竖线分隔
    const parts = normalizedLine.includes("\t")
      ? normalizedLine.split("\t")
      : normalizedLine.split("|");

    const word = normalizeWord(parts[0] ?? "");
    let rawCol1 = (parts[1] ?? "").trim();
    let rawCol2 = (parts[2] ?? "").trim();

    if (!word) {
      skippedLines.push({ lineNumber, reason: "单词为空", raw: trimmed });
      continue;
    }

    // 智能识别：若有 3 列，且第 2 列带有音标特征（如以 [ 或 / 包裹，或不含中文字符）而第 3 列含有中文字符，
    // 则自动识别为 word | phonetic | meaning，反转为正确的 meaning 与 phonetic
    let meaning = rawCol1;
    let phonetic = rawCol2 ? cleanPhonetic(rawCol2) : "";

    if (rawCol1 && rawCol2) {
      const col1IsPhoneticLike =
        (/^[[/].*[\]/]$/.test(rawCol1) || !/[\u4e00-\u9fa5]/.test(rawCol1)) &&
        /[\u4e00-\u9fa5]/.test(rawCol2);
      if (col1IsPhoneticLike) {
        phonetic = cleanPhonetic(rawCol1);
        meaning = rawCol2;
      }
    }

    if (!meaning) {
      skippedLines.push({
        lineNumber,
        reason: "释义为空（竖线 | 或 Tab 后的第二列）",
        raw: trimmed,
      });
      continue;
    }

    const entry: BulkImportEntry = { word, meaning };
    if (phonetic) entry.phonetic = phonetic;
    entries.push(entry);
  }

  return { entries, skippedLines, format: "text" };
}

/**
 * 解析批量导入文本，自动识别 JSON 或文本格式。
 * 对重复单词进行去重（保留第一个出现的条目）。
 */
export function parseBulkImportText(raw: string): BulkImportParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { entries: [], skippedLines: [], format: "text" };
  }

  const result = tryParseJson(trimmed) ?? parseText(trimmed);

  // 去重（词形相同则只保留首次出现）
  const seen = new Set<string>();
  const deduped: BulkImportEntry[] = [];
  for (const entry of result.entries) {
    if (!seen.has(entry.word)) {
      seen.add(entry.word);
      deduped.push(entry);
    }
  }

  return { ...result, entries: deduped };
}
