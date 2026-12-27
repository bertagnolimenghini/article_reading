import type { VideoTranscript } from "./types";

const TED_HOSTS = new Set(["ted.com", "www.ted.com", "embed.ted.com"]);
const TED_SLUG_PATTERN = /^[A-Za-z0-9_-]{1,200}$/u;
const MAX_HTML_LENGTH = 8_000_000;
const MAX_PARAGRAPHS = 5_000;
const MAX_CUES_PER_PARAGRAPH = 2_000;
const MAX_CUE_LENGTH = 20_000;
const MAX_TRANSCRIPT_CHARACTERS = 600_000;
const NEXT_DATA_PATTERN =
  /<script\b[^>]*\bid\s*=\s*["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/iu;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu;

export interface TedTalkReference {
  provider: "ted";
  slug: string;
  pageUrl: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.replace(CONTROL_CHARACTERS, "").trim();
  return text ? text.slice(0, maxLength) : null;
}

/**
 * 识别 TED 演讲链接，返回统一的演讲页面地址。
 *
 * 支持 `https://www.ted.com/talks/<slug>`、`/transcript` 子页面、
 * 无 www 域名以及带查询参数的分享链接；其他网站返回 null。
 */
export function parseTedTalkUrl(input: string): TedTalkReference | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (!TED_HOSTS.has(url.hostname.toLowerCase())) {
    return null;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[0] !== "talks" || segments.length < 2 || segments.length > 3) {
    return null;
  }

  const slug = segments[1] ?? "";
  if (!TED_SLUG_PATTERN.test(slug)) {
    return null;
  }
  if (segments.length === 3 && segments[2] !== "transcript") {
    return null;
  }

  return {
    provider: "ted",
    slug,
    pageUrl: `https://www.ted.com/talks/${slug}`,
  };
}

function readCanonicalUrl(value: unknown, fallbackUrl: string): string {
  const text = readText(value, 500);
  if (!text) {
    return fallbackUrl;
  }

  const reference = parseTedTalkUrl(text);
  return reference ? reference.pageUrl : fallbackUrl;
}

function readPublishedAt(value: unknown): string | null {
  const text = readText(value, 64);
  if (!text) {
    return null;
  }

  const time = Date.parse(text);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function readLanguageCode(...candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    const text = readText(candidate, 16);
    if (text && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u.test(text)) {
      return text.toLowerCase();
    }
  }

  return null;
}

function readParagraphs(value: unknown): string[][] {
  if (!Array.isArray(value)) {
    throw new Error("TED 页面中的文稿结构无法识别。");
  }
  if (value.length > MAX_PARAGRAPHS) {
    throw new Error("TED 文稿段落数量超出可处理范围。");
  }

  let totalCharacters = 0;
  const paragraphs: string[][] = [];

  for (const paragraph of value) {
    if (!isRecord(paragraph) || !Array.isArray(paragraph.cues)) {
      continue;
    }
    if (paragraph.cues.length > MAX_CUES_PER_PARAGRAPH) {
      throw new Error("TED 文稿段落长度超出可处理范围。");
    }

    const cues: string[] = [];
    for (const cue of paragraph.cues) {
      if (!isRecord(cue)) {
        continue;
      }

      const text = readText(cue.text, MAX_CUE_LENGTH);
      if (!text) {
        continue;
      }

      totalCharacters += text.length;
      if (totalCharacters > MAX_TRANSCRIPT_CHARACTERS) {
        throw new Error("TED 文稿长度超出可处理范围。");
      }
      cues.push(text);
    }

    if (cues.length > 0) {
      paragraphs.push(cues);
    }
  }

  return paragraphs;
}

/**
 * 从 TED 演讲页面 HTML 中提取文稿。
 *
 * TED 页面通过 Next.js 的 `__NEXT_DATA__` JSON 输出文稿。页面内容不可信：
 * 只读取需要的字段，逐项校验类型与长度，所有文本按纯文本处理。
 */
export function extractTedTranscript(
  html: string,
  reference: TedTalkReference,
): VideoTranscript {
  if (typeof html !== "string" || html.length === 0) {
    throw new Error("TED 页面内容为空。");
  }
  if (html.length > MAX_HTML_LENGTH) {
    throw new Error("TED 页面内容过大，无法处理。");
  }

  const match = NEXT_DATA_PATTERN.exec(html);
  if (!match?.[1]) {
    throw new Error("未在 TED 页面中找到文稿数据，页面结构可能已变化。");
  }

  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    throw new Error("TED 页面中的文稿数据格式不正确。");
  }

  const props = isRecord(data) ? data.props : null;
  const pageProps = isRecord(props) ? props.pageProps : null;
  if (!isRecord(pageProps)) {
    throw new Error("TED 页面中的文稿结构无法识别。");
  }

  const videoData = isRecord(pageProps.videoData) ? pageProps.videoData : {};
  const transcriptData = isRecord(pageProps.transcriptData)
    ? pageProps.transcriptData
    : null;
  const translation =
    transcriptData && isRecord(transcriptData.translation)
      ? transcriptData.translation
      : null;

  if (!translation) {
    throw new Error("该 TED 演讲暂未提供文稿。");
  }

  const paragraphs = readParagraphs(translation.paragraphs);
  if (paragraphs.length === 0) {
    throw new Error("该 TED 演讲的文稿为空。");
  }

  const translationLanguage = isRecord(translation.language)
    ? translation.language.internalLanguageCode
    : null;

  return {
    provider: "ted",
    title: readText(videoData.title, 160) ?? reference.slug.replace(/_/gu, " "),
    speaker: readText(videoData.presenterDisplayName, 120),
    sourceUrl: readCanonicalUrl(videoData.canonicalUrl, reference.pageUrl),
    publishedAt: readPublishedAt(videoData.publishedAt),
    languageCode: readLanguageCode(
      translationLanguage,
      videoData.internalLanguageCode,
      videoData.audioInternalLanguageCode,
    ),
    paragraphs,
  };
}
