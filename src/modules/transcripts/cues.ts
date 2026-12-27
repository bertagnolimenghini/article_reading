export interface TimedCue {
  startMs: number;
  durationMs: number;
  text: string;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const ENTITY_PATTERN = /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos|nbsp));/giu;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu;
const VTT_TIMESTAMP_PATTERN =
  /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})/u;
const SENTENCE_END_PATTERN = /[.!?。！？…]["'”’)\]]*$/u;
const SOUND_ONLY_CUE_PATTERN =
  /^(?:[(\[（【][^)\]）】]{1,40}[)\]）】]|♪[^♪]{0,200}♪|\s)+$/u;

const PARAGRAPH_PAUSE_GAP_MS = 2_000;
const SOFT_PAUSE_GAP_MS = 500;
const SENTENCE_PARAGRAPH_TARGET_CHARS = 360;
const SOFT_PARAGRAPH_TARGET_CHARS = 500;
const HARD_PARAGRAPH_MAX_CHARS = 650;
const MAX_VTT_LENGTH = 8_000_000;
const MAX_CUES = 20_000;
const MAX_TOTAL_CHARS = 600_000;

/**
 * 单遍安全解码 XML/HTML 字符实体（不经过 DOM，无 XSS 风险，也不发生二次解码）。
 */
export function decodeXmlEntities(input: string): string {
  return input
    .replace(
      ENTITY_PATTERN,
      (match, dec: string | undefined, hex: string | undefined, named: string | undefined) => {
        if (dec !== undefined) {
          const codePoint = Number.parseInt(dec, 10);
          return codePoint > 0 && codePoint <= 0x10ffff
            ? String.fromCodePoint(codePoint)
            : match;
        }
        if (hex !== undefined) {
          const codePoint = Number.parseInt(hex, 16);
          return codePoint > 0 && codePoint <= 0x10ffff
            ? String.fromCodePoint(codePoint)
            : match;
        }
        if (named !== undefined) {
          return NAMED_ENTITIES[named.toLowerCase()] ?? match;
        }
        return match;
      },
    )
    .replace(CONTROL_CHARACTERS, "");
}

function toMs(
  hours: string | undefined,
  minutes: string,
  seconds: string,
  millis: string,
): number {
  const h = hours ? Number.parseInt(hours, 10) : 0;
  const m = Number.parseInt(minutes, 10);
  const s = Number.parseInt(seconds, 10);
  const ms = Number.parseInt(millis, 10);
  return ((h * 60 + m) * 60 + s) * 1000 + ms;
}

/**
 * 解析 WebVTT / SRT 风格字幕为带时间戳的纯文本片段。
 * 去除 <i>、<c>、<v> 等字幕内联标签并安全解码实体。
 */
export function parseWebVtt(input: string): TimedCue[] {
  if (typeof input !== "string" || input.length === 0) {
    throw new Error("字幕内容为空。");
  }
  if (input.length > MAX_VTT_LENGTH) {
    throw new Error("字幕内容过大，无法处理。");
  }

  const normalized = input.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");
  const blocks = normalized.split(/\n{2,}/u);
  const cues: TimedCue[] = [];
  let totalChars = 0;

  for (const rawBlock of blocks) {
    const lines = rawBlock
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      continue;
    }

    const first = lines[0] ?? "";
    if (
      first.startsWith("WEBVTT") ||
      first.startsWith("NOTE") ||
      first.startsWith("STYLE") ||
      first.startsWith("REGION")
    ) {
      continue;
    }

    const timeLineIndex = lines.findIndex((line) =>
      VTT_TIMESTAMP_PATTERN.test(line),
    );
    if (timeLineIndex === -1) {
      continue;
    }

    const timeMatch = VTT_TIMESTAMP_PATTERN.exec(lines[timeLineIndex] ?? "");
    if (!timeMatch) {
      continue;
    }

    const startMs = toMs(
      timeMatch[1],
      timeMatch[2] ?? "0",
      timeMatch[3] ?? "0",
      timeMatch[4] ?? "0",
    );
    const endMs = toMs(
      timeMatch[5],
      timeMatch[6] ?? "0",
      timeMatch[7] ?? "0",
      timeMatch[8] ?? "0",
    );

    const rawText = lines
      .slice(timeLineIndex + 1)
      .join(" ")
      .replace(/<[^>]{1,120}>/gu, " ");
    const text = decodeXmlEntities(rawText).replace(/\s+/gu, " ").trim();
    if (!text) {
      continue;
    }

    const previous = cues[cues.length - 1];
    if (previous && previous.text === text) {
      continue;
    }

    if (cues.length >= MAX_CUES) {
      throw new Error("字幕片段数量超出可处理范围。");
    }
    totalChars += text.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      throw new Error("字幕总长度超出可处理范围。");
    }

    cues.push({
      startMs,
      durationMs: Math.max(0, endMs - startMs),
      text,
    });
  }

  return cues;
}

/**
 * 将平铺的带时间戳字幕片段（YouTube / Vimeo）智能归组为易阅读的段落。
 *
 * 规则：
 * 1. 纯音效标注（如 [Music]、[Applause]）独立成段作为自然分隔（随后由清理阶段去除）；
 * 2. 停顿间隔 >= 2 秒时分段；
 * 3. 段落已满约 360 字符且上一句以句末标点结束时分段；
 * 4. 针对无标点自动字幕（ASR）：满 500 字符遇停顿 >= 0.5 秒分段，或满 650 字符强制分段。
 */
export function groupTimedCuesIntoParagraphs(cues: TimedCue[]): string[][] {
  const paragraphs: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;
  let prevEndMs: number | null = null;
  let prevText = "";

  const flush = () => {
    if (current.length > 0) {
      paragraphs.push(current);
      current = [];
      currentChars = 0;
    }
  };

  for (const cue of cues) {
    const text = cue.text.replace(/\s+/gu, " ").trim();
    if (!text) {
      continue;
    }

    if (SOUND_ONLY_CUE_PATTERN.test(text)) {
      flush();
      paragraphs.push([text]);
      prevEndMs = cue.startMs + cue.durationMs;
      prevText = "";
      continue;
    }

    const gapMs = prevEndMs === null ? 0 : cue.startMs - prevEndMs;
    const shouldBreak =
      current.length > 0 &&
      (gapMs >= PARAGRAPH_PAUSE_GAP_MS ||
        (currentChars >= SENTENCE_PARAGRAPH_TARGET_CHARS &&
          SENTENCE_END_PATTERN.test(prevText)) ||
        (currentChars >= SOFT_PARAGRAPH_TARGET_CHARS &&
          gapMs >= SOFT_PAUSE_GAP_MS) ||
        currentChars >= HARD_PARAGRAPH_MAX_CHARS);

    if (shouldBreak) {
      flush();
    }

    current.push(text);
    currentChars += text.length + 1;
    prevEndMs = cue.startMs + cue.durationMs;
    prevText = text;
  }

  flush();
  return paragraphs;
}
