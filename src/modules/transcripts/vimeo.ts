import type { PageFetcher } from "../../shared/ports/page-fetcher";
import { groupTimedCuesIntoParagraphs, parseWebVtt } from "./cues";
import type { VideoTranscript } from "./types";

const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const ALLOWED_CAPTION_HOSTS = new Set([
  "captions.vimeo.com",
  "player.vimeo.com",
]);
const VIDEO_ID_PATTERN = /^\d{1,15}$/u;
const LANGUAGE_TAG_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u;
const MAX_CONFIG_LENGTH = 4_000_000;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu;

export interface VimeoVideoReference {
  provider: "vimeo";
  videoId: string;
  pageUrl: string;
  configUrl: string;
  preferredLanguage: string | null;
}

export interface VimeoTrack {
  url: string;
  languageCode: string;
  label: string | null;
}

export interface VimeoConfigMetadata {
  title: string;
  speaker: string | null;
  selectedTrack: VimeoTrack;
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

function readLanguageHint(url: URL): string | null {
  const raw = url.searchParams.get("hl") ?? url.searchParams.get("lang");
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  return LANGUAGE_TAG_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
}

/**
 * 识别 Vimeo 公开视频链接。
 *
 * 支持 `vimeo.com/<id>`、`player.vimeo.com/video/<id>`、
 * `vimeo.com/channels/<name>/<id>` 与 `vimeo.com/manage/videos/<id>`。
 */
export function parseVimeoUrl(input: string): VimeoVideoReference | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!VIMEO_HOSTS.has(host)) {
    return null;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  let videoId: string | null = null;

  if (host === "player.vimeo.com") {
    if (segments.length === 2 && segments[0] === "video") {
      videoId = segments[1] ?? null;
    }
  } else if (segments.length === 1) {
    videoId = segments[0] ?? null;
  } else if (segments.length === 2 && segments[0] === "video") {
    videoId = segments[1] ?? null;
  } else if (
    segments.length === 3 &&
    (segments[0] === "channels" ||
      (segments[0] === "manage" && segments[1] === "videos"))
  ) {
    videoId = segments[2] ?? null;
  }

  if (!videoId || !VIDEO_ID_PATTERN.test(videoId)) {
    return null;
  }

  return {
    provider: "vimeo",
    videoId,
    pageUrl: `https://vimeo.com/${videoId}`,
    configUrl: `https://player.vimeo.com/video/${videoId}/config`,
    preferredLanguage: readLanguageHint(url),
  };
}

function parseSafeCaptionUrl(value: unknown): string | null {
  const raw = readText(value, 2_000);
  if (!raw) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(raw, "https://player.vimeo.com");
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    !ALLOWED_CAPTION_HOSTS.has(url.hostname.toLowerCase())
  ) {
    return null;
  }
  return url.toString();
}

function matchesLanguage(trackLang: string, target: string): boolean {
  const a = trackLang.toLowerCase();
  const b = target.toLowerCase();
  return a === b || a.startsWith(`${b}-`) || b.startsWith(`${a}-`);
}

export function parseVimeoConfig(
  jsonText: string,
  reference: VimeoVideoReference,
): VimeoConfigMetadata {
  if (typeof jsonText !== "string" || jsonText.length === 0) {
    throw new Error("Vimeo 视频配置返回为空。");
  }
  if (jsonText.length > MAX_CONFIG_LENGTH) {
    throw new Error("Vimeo 视频配置过大，无法处理。");
  }

  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error("Vimeo 视频配置格式不正确。");
  }
  if (!isRecord(data)) {
    throw new Error("Vimeo 视频配置结构无法识别。");
  }

  const video = isRecord(data.video) ? data.video : {};
  const owner = isRecord(video.owner) ? video.owner : {};
  const request = isRecord(data.request) ? data.request : {};
  const rawTracks = Array.isArray(request.text_tracks)
    ? request.text_tracks
    : [];

  const tracks: VimeoTrack[] = [];
  for (const raw of rawTracks) {
    if (!isRecord(raw)) {
      continue;
    }
    const url = parseSafeCaptionUrl(raw.url);
    const lang = readText(raw.lang, 16);
    if (!url || !lang || !LANGUAGE_TAG_PATTERN.test(lang)) {
      continue;
    }
    tracks.push({
      url,
      languageCode: lang.toLowerCase(),
      label: readText(raw.label, 80),
    });
  }

  if (tracks.length === 0) {
    throw new Error("该 Vimeo 视频暂未提供公开字幕或文稿。");
  }

  const selectedTrack =
    (reference.preferredLanguage
      ? tracks.find((track) =>
          matchesLanguage(track.languageCode, reference.preferredLanguage!),
        )
      : undefined) ??
    tracks.find((track) => matchesLanguage(track.languageCode, "en")) ??
    tracks.find((track) => matchesLanguage(track.languageCode, "zh")) ??
    tracks[0]!;

  return {
    title: readText(video.title, 160) ?? `Vimeo ${reference.videoId}`,
    speaker: readText(owner.name, 120),
    selectedTrack,
  };
}

/**
 * 获取并解析 Vimeo 公开视频文稿（WebVTT 字幕）。
 */
export async function fetchVimeoTranscript(
  reference: VimeoVideoReference,
  fetcher: PageFetcher,
): Promise<VideoTranscript> {
  let configJson: string;
  try {
    configJson = await fetcher.fetchText(reference.configUrl);
  } catch (caught) {
    throw new Error(
      `获取 Vimeo 视频信息失败：${caught instanceof Error && caught.message ? caught.message : "请检查网络连接或确认视频为公开状态。"}`,
    );
  }

  const metadata = parseVimeoConfig(configJson, reference);

  let vttText: string;
  try {
    vttText = await fetcher.fetchText(metadata.selectedTrack.url);
  } catch (caught) {
    throw new Error(
      `获取 Vimeo 字幕失败：${caught instanceof Error && caught.message ? caught.message : "请检查网络连接后重试。"}`,
    );
  }

  const cues = parseWebVtt(vttText);
  const paragraphs = groupTimedCuesIntoParagraphs(cues);
  if (paragraphs.length === 0) {
    throw new Error("该 Vimeo 视频的字幕为空。");
  }

  return {
    provider: "vimeo",
    title: metadata.title,
    speaker: metadata.speaker,
    sourceUrl: reference.pageUrl,
    publishedAt: null,
    languageCode: metadata.selectedTrack.languageCode,
    captionLabel: metadata.selectedTrack.label,
    isAutoGenerated: false,
    paragraphs,
  };
}
