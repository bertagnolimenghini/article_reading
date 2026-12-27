import type { ArticleLanguage } from "../../shared/domain";

const ZERO_WIDTH_CHARACTERS = /[\u200B-\u200D\u2060\uFEFF]/g;

/**
 * 规范化用户输入的文章标题；空白标题保留为空，由调用方拒绝保存。
 */
export function normalizeArticleTitle(input: string): string {
  return input
    .replace(ZERO_WIDTH_CHARACTERS, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 使用正文的首个非空行建议标题；没有可读首行时不生成默认标题。
 */
export function suggestArticleTitle(
  plainText: string,
  maxLength = 160,
): string {
  const firstReadableLine =
    plainText
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => normalizeArticleTitle(line))
      .find((line) => line.length > 0) ?? "";

  return firstReadableLine.slice(0, Math.max(0, maxLength));
}

/**
 * 判断来源地址是否是无凭据的绝对 HTTP(S) URL。
 */
export function isSafeSourceUrl(
  input: string | null | undefined,
): boolean {
  if (input === null || input === undefined || input.trim() === "") {
    return true;
  }

  try {
    const url = new URL(input.trim());
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

/**
 * 规范化可选来源地址；无效或危险地址由调用方作为表单错误处理。
 */
export function normalizeSourceUrl(
  input: string | null | undefined,
): string | null {
  if (input === null || input === undefined || input.trim() === "") {
    return null;
  }

  const trimmed = input.trim();
  if (!isSafeSourceUrl(trimmed)) {
    throw new Error("来源 URL 仅支持不含账号密码的 http 或 https 地址");
  }

  return new URL(trimmed).toString();
}

function countMatches(input: string, pattern: RegExp): number {
  return Array.from(input.matchAll(pattern)).length;
}

/**
 * 根据正文中的汉字和拉丁字母比例保守判断文章语言。
 */
export function detectArticleLanguage(input: string): ArticleLanguage {
  const hanCount = countMatches(input, /\p{Script=Han}/gu);
  const latinInput =
    hanCount > 0
      ? input.replace(/\b\p{Lu}{2,5}\b/gu, "")
      : input;
  const latinCount = countMatches(latinInput, /\p{Script=Latin}/gu);
  const recognizedCount = hanCount + latinCount;

  if (recognizedCount === 0) {
    return "unknown";
  }
  if (hanCount === 0) {
    return "en";
  }
  if (latinCount === 0) {
    return "zh";
  }

  const minorityRatio = Math.min(hanCount, latinCount) / recognizedCount;
  if (minorityRatio >= 0.15) {
    return "mixed";
  }

  return hanCount > latinCount ? "zh" : "en";
}
