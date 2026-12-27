import type { TranscriptCleanupStats } from "./types";

const SOUND_TAG_WORDS = [
  "applause",
  "audience",
  "audio",
  "beep",
  "cheering",
  "cheers",
  "gasps?",
  "inaudible",
  "laughs?",
  "laughter",
  "music",
  "noise",
  "recording",
  "sighs?",
  "silence",
  "singing",
  "sound",
  "video",
  "whistles?",
  "掌声",
  "笑声",
  "音乐",
].join("|");

const SOUND_TAG_PATTERN = new RegExp(
  `[(\\[（【]\\s*(?:${SOUND_TAG_WORDS})(?![\\p{L}])[^)\\]）】]{0,60}[)\\]）】]`,
  "giu",
);
const MUSIC_LYRICS_PATTERN = /♪[^♪]{0,300}♪|♪/gu;
/** YouTube 字幕中常见的说话人切换符号，如 ">> Hello"。 */
const SPEAKER_ARROW_PATTERN = /(?:^|\s)>>+\s*/gu;

/** 只匹配完整单词形式的口头填充词，不影响 "umbrella"、"human" 等正常单词。 */
const FILLER_PATTERN = /^(?:u+h+m*|u+m+|e+r+m+|h+m+|m+h+m+)$/iu;

/**
 * 英语中合法的相邻重复词，不做去重；
 * 例如 "had had"、"that that"、"very very"、"bye bye"。
 */
const ALLOWED_REPEATS = new Set([
  "again",
  "bye",
  "far",
  "go",
  "ha",
  "had",
  "knock",
  "la",
  "many",
  "more",
  "no",
  "over",
  "really",
  "so",
  "that",
  "very",
  "well",
  "yeah",
]);

const SENTENCE_END_PATTERN = /[.!?…]["'”’)]*$/u;
const TRAILING_PUNCTUATION_PATTERN = /[,.;:!?…—–-]+$/u;

function normalizeWord(token: string): string {
  return token
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function capitalizeFirstLetter(token: string): string {
  return token.replace(/\p{Ll}/u, (letter) => letter.toUpperCase());
}

function emptyStats(): TranscriptCleanupStats {
  return { removedSoundTags: 0, removedFillers: 0, removedRepeats: 0 };
}

/**
 * 清理单段文稿中的填充词与相邻重复词。
 *
 * 删除位于句首的填充词后，把下一个单词首字母改为大写，保持句子可读。
 */
function cleanTokens(text: string, stats: TranscriptCleanupStats): string {
  const tokens = text.split(/\s+/u).filter(Boolean);
  const kept: string[] = [];
  let capitalizeNext = false;

  tokens.forEach((token, index) => {
    const word = normalizeWord(token);
    const previous = kept[kept.length - 1];
    const atSentenceStart =
      previous === undefined || SENTENCE_END_PATTERN.test(previous);

    if (word && FILLER_PATTERN.test(word)) {
      stats.removedFillers += 1;
      if (atSentenceStart) {
        capitalizeNext = true;
      } else if (
        previous !== undefined &&
        SENTENCE_END_PATTERN.test(token) &&
        !TRAILING_PUNCTUATION_PATTERN.test(previous)
      ) {
        // "so, um." 这类以填充词结尾的句子，把句末标点交还给前一个单词。
        kept[kept.length - 1] = `${previous}${token.slice(-1)}`;
      }
      return;
    }

    if (
      previous !== undefined &&
      index > 0 &&
      word &&
      !/^\p{N}+$/u.test(word) &&
      !ALLOWED_REPEATS.has(word) &&
      normalizeWord(previous) === word &&
      !TRAILING_PUNCTUATION_PATTERN.test(previous)
    ) {
      stats.removedRepeats += 1;
      kept[kept.length - 1] = token.length > previous.length ? token : previous;
      return;
    }

    kept.push(capitalizeNext ? capitalizeFirstLetter(token) : token);
    capitalizeNext = false;
  });

  return kept
    .join(" ")
    .replace(/^[,;:—–-]+\s*/u, "")
    .replace(/\s+([,.;:!?…])/gu, "$1");
}

/**
 * 把字幕片段整理为可阅读的段落文稿。
 *
 * - 合并字幕片段内的换行；
 * - 删除 (Laughter)、(Applause)、♪ 等非语音标注；
 * - 删除 um、uh 等口头填充词与明显的相邻重复词；
 * - 移除清理后为空的段落。
 */
export function cleanTranscriptParagraphs(paragraphs: string[][]): {
  paragraphs: string[];
  stats: TranscriptCleanupStats;
} {
  const stats = emptyStats();
  const cleaned: string[] = [];

  for (const cues of paragraphs) {
    let text = cues.join(" ").replace(/\s+/gu, " ").trim();

    text = text.replace(SOUND_TAG_PATTERN, () => {
      stats.removedSoundTags += 1;
      return " ";
    });
    text = text.replace(MUSIC_LYRICS_PATTERN, () => {
      stats.removedSoundTags += 1;
      return " ";
    });
    text = text.replace(SPEAKER_ARROW_PATTERN, " ");

    text = cleanTokens(text.replace(/\s+/gu, " ").trim(), stats);
    if (/[\p{L}\p{N}]/u.test(text)) {
      cleaned.push(text);
    }
  }

  return { paragraphs: cleaned, stats };
}
