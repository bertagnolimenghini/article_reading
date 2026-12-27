import type { PageFetcher } from "../../shared/ports/page-fetcher";
import type { TranscriptCorrector } from "../../shared/ports/transcript-corrector";
import { cleanTranscriptParagraphs } from "./cleanup";
import { chunkParagraphs, mergeCorrectedParagraphs } from "./correction";
import {
  extractTedTranscript,
  parseTedTalkUrl,
  type TedTalkReference,
} from "./ted";
import type {
  TranscriptCorrection,
  TranscriptCorrectionSummary,
  TranscriptImportProgress,
  TranscriptImportResult,
  VideoTranscript,
} from "./types";
import {
  fetchVimeoTranscript,
  parseVimeoUrl,
  type VimeoVideoReference,
} from "./vimeo";
import {
  fetchYouTubeTranscript,
  parseYouTubeUrl,
  type YouTubeVideoReference,
} from "./youtube";

export const UNSUPPORTED_VIDEO_URL_MESSAGE =
  "暂支持 TED、YouTube（含 youtu.be / Shorts / Live）和 Vimeo 公开视频链接。";

export type VideoSourceReference =
  | TedTalkReference
  | YouTubeVideoReference
  | VimeoVideoReference;

/** 判断链接是否属于已支持的视频文稿来源（TED / YouTube / Vimeo）。 */
export function parseVideoSourceUrl(input: string): VideoSourceReference | null {
  return (
    parseTedTalkUrl(input) ??
    parseYouTubeUrl(input) ??
    parseVimeoUrl(input)
  );
}

export interface TranscriptImportOptions {
  fetcher: PageFetcher;
  /** 不提供时只做本地清理，不调用外部 AI。 */
  corrector?: TranscriptCorrector | null;
  onProgress?: (progress: TranscriptImportProgress) => void;
}

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message ? caught.message : fallback;
}

function dedupeCorrections(
  corrections: TranscriptCorrection[],
): TranscriptCorrection[] {
  const seen = new Set<string>();
  return corrections.filter((correction) => {
    const key = `${correction.from.toLowerCase()}→${correction.to.toLowerCase()}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

async function fetchRawTranscript(
  reference: VideoSourceReference,
  fetcher: PageFetcher,
): Promise<VideoTranscript> {
  if (reference.provider === "ted") {
    let html: string;
    try {
      html = await fetcher.fetchText(reference.pageUrl);
    } catch (caught) {
      throw new Error(
        `获取视频页面失败：${errorMessage(caught, "请检查网络连接后重试。")}`,
      );
    }
    return extractTedTranscript(html, reference);
  }

  if (reference.provider === "youtube") {
    return fetchYouTubeTranscript(reference, fetcher);
  }

  return fetchVimeoTranscript(reference, fetcher);
}

async function correctParagraphs(
  paragraphs: string[],
  corrector: TranscriptCorrector,
  onProgress: TranscriptImportOptions["onProgress"],
): Promise<{ paragraphs: string[]; summary: TranscriptCorrectionSummary }> {
  const chunks = chunkParagraphs(paragraphs);
  const result = [...paragraphs];
  const corrections: TranscriptCorrection[] = [];
  let rejectedParagraphs = 0;
  let failedChunks = 0;
  let lastError: string | null = null;

  for (const [index, chunk] of chunks.entries()) {
    onProgress?.({ stage: "correcting", done: index, total: chunks.length });

    let corrected: string[];
    try {
      corrected = await corrector.correctTranscript(chunk.paragraphs);
    } catch (caught) {
      failedChunks += 1;
      lastError = errorMessage(caught, "AI 校对失败。");
      continue;
    }

    if (!Array.isArray(corrected) || corrected.length !== chunk.paragraphs.length) {
      failedChunks += 1;
      lastError = "AI 返回的段落数量与原文不一致，已保留本地清理结果。";
      continue;
    }

    const merged = mergeCorrectedParagraphs(chunk.paragraphs, corrected);
    merged.paragraphs.forEach((paragraph, offset) => {
      result[chunk.start + offset] = paragraph;
    });
    corrections.push(...merged.corrections);
    rejectedParagraphs += merged.rejectedParagraphs;
  }

  onProgress?.({ stage: "correcting", done: chunks.length, total: chunks.length });

  const status =
    failedChunks === 0
      ? "applied"
      : failedChunks === chunks.length
        ? "failed"
        : "partial";

  return {
    paragraphs: result,
    summary: {
      status,
      corrections: dedupeCorrections(corrections),
      rejectedParagraphs,
      failedChunks,
      totalChunks: chunks.length,
      message:
        status === "failed"
          ? `AI 校对未完成：${lastError ?? "未知错误"}已保留本地清理结果。`
          : status === "partial"
            ? `部分段落 AI 校对失败（${failedChunks}/${chunks.length} 组）：${lastError ?? "未知错误"}`
            : null,
    },
  };
}

/**
 * 抓取视频链接（TED / YouTube / Vimeo）对应的文稿，并整理为可阅读、可高亮的段落。
 *
 * 1. 识别链接并抓取页面或公开字幕（外部内容视为不可信）；
 * 2. 校验并提取文稿，平铺字幕自动按停顿与句末归组段落；
 * 3. 本地清理非语音标注、填充词和相邻重复词；
 * 4. 可选：交给 AI 只修正语音识别错误，逐段校验后合并，失败时保留本地结果。
 */
export async function importVideoTranscript(
  url: string,
  options: TranscriptImportOptions,
): Promise<TranscriptImportResult> {
  const reference = parseVideoSourceUrl(url);
  if (!reference) {
    throw new Error(UNSUPPORTED_VIDEO_URL_MESSAGE);
  }

  options.onProgress?.({ stage: "fetching" });
  const transcript = await fetchRawTranscript(reference, options.fetcher);

  options.onProgress?.({ stage: "cleaning" });
  const cleaned = cleanTranscriptParagraphs(transcript.paragraphs);
  if (cleaned.paragraphs.length === 0) {
    throw new Error("文稿清理后没有可阅读的文字。");
  }

  let paragraphs = cleaned.paragraphs;
  let correction: TranscriptCorrectionSummary = {
    status: "skipped",
    corrections: [],
    rejectedParagraphs: 0,
    failedChunks: 0,
    totalChunks: 0,
    message: null,
  };

  if (options.corrector) {
    const corrected = await correctParagraphs(
      paragraphs,
      options.corrector,
      options.onProgress,
    );
    paragraphs = corrected.paragraphs;
    correction = corrected.summary;
  }

  return {
    provider: transcript.provider,
    title: transcript.title,
    speaker: transcript.speaker,
    sourceUrl: transcript.sourceUrl,
    publishedAt: transcript.publishedAt,
    languageCode: transcript.languageCode,
    captionLabel: transcript.captionLabel ?? null,
    isAutoGenerated: Boolean(transcript.isAutoGenerated),
    paragraphs,
    cleanup: cleaned.stats,
    correction,
  };
}
