import {
  ARTICLE_SCHEMA_VERSION,
  BACKUP_FORMAT_VERSION,
  type AppSetting,
  type Article,
  type ArticleLanguage,
  type BackupFile,
  type BackupPreview,
  type Highlight,
  type HighlightKind,
} from "../../shared/domain";
import { createArticleExtensions } from "../../shared/tiptap";
import { getSchema } from "@tiptap/core";

type UnknownRecord = Record<string, unknown>;

const ARTICLE_LANGUAGES: ReadonlySet<ArticleLanguage> = new Set([
  "zh",
  "en",
  "mixed",
  "unknown",
]);

const HIGHLIGHT_KINDS: ReadonlySet<HighlightKind> = new Set([
  "word",
  "sentence",
  "other",
]);

const ISO_UTC_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/u;

const FORBIDDEN_OBJECT_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const MAX_JSON_DEPTH = 100;
const ARTICLE_DOCUMENT_SCHEMA = getSchema(createArticleExtensions());

const BACKUP_KEYS = [
  "formatVersion",
  "exportedAt",
  "articles",
  "highlights",
  "settings",
] as const;

const ARTICLE_KEYS = [
  "id",
  "title",
  "sourceUrl",
  "language",
  "contentJson",
  "plainText",
  "contentVersion",
  "schemaVersion",
  "createdAt",
  "updatedAt",
] as const;

const HIGHLIGHT_KEYS = [
  "id",
  "articleId",
  "kind",
  "from",
  "to",
  "selectedText",
  "prefixText",
  "suffixText",
  "articleContentVersion",
  "createdAt",
  "updatedAt",
] as const;

const SETTING_KEYS = [
  "key",
  "value",
  "schemaVersion",
  "updatedAt",
] as const;

const CONTENT_NODE_KEYS = [
  "type",
  "attrs",
  "content",
  "marks",
  "text",
] as const;

const CONTENT_MARK_KEYS = ["type", "attrs"] as const;

export class BackupValidationError extends Error {
  readonly path: string;

  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "BackupValidationError";
    this.path = path;
  }
}

function fail(path: string, message: string): never {
  throw new BackupValidationError(path, message);
}

function isPlainRecord(value: unknown): value is UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value) as object | null;
  return prototype === Object.prototype || prototype === null;
}

function requireRecord(value: unknown, path: string): UnknownRecord {
  if (!isPlainRecord(value)) {
    fail(path, "必须是普通对象");
  }

  return value;
}

function requireExactKeys(
  value: UnknownRecord,
  keys: readonly string[],
  path: string,
  optionalKeys: readonly string[] = [],
): void {
  const expected = new Set([...keys, ...optionalKeys]);

  for (const key of Object.keys(value)) {
    if (!expected.has(key)) {
      fail(`${path}.${key}`, "存在不支持的字段");
    }
  }

  for (const key of keys) {
    if (!Object.hasOwn(value, key)) {
      fail(`${path}.${key}`, "缺少必填字段");
    }
  }
}

function requireArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    fail(path, "必须是数组");
  }

  return value;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string") {
    fail(path, "必须是字符串");
  }

  return value;
}

function requireNonEmptyString(value: unknown, path: string): string {
  const result = requireString(value, path);
  if (result.trim().length === 0) {
    fail(path, "不得为空");
  }

  return result;
}

function requireNormalizedIdentifier(value: unknown, path: string): string {
  const result = requireNonEmptyString(value, path);
  if (result !== result.trim()) {
    fail(path, "首尾不得包含空白");
  }

  return result;
}

function requireInteger(
  value: unknown,
  path: string,
  minimum: number,
): number {
  if (!Number.isInteger(value) || (value as number) < minimum) {
    fail(path, `必须是大于或等于 ${minimum} 的整数`);
  }

  return value as number;
}

function requireIsoUtc(value: unknown, path: string): string {
  const result = requireString(value, path);
  const match = ISO_UTC_PATTERN.exec(result);
  if (!match) {
    fail(path, "必须是有效的 ISO 8601 UTC 时间");
  }

  const seconds = match[1];
  const milliseconds = (match[2] ?? "").padEnd(3, "0");
  const normalized = `${seconds}.${milliseconds}Z`;
  if (
    !Number.isFinite(Date.parse(result)) ||
    new Date(result).toISOString() !== normalized
  ) {
    fail(path, "必须是有效的 ISO 8601 UTC 时间");
  }

  return result;
}

function requireTimestampOrder(
  createdAt: string,
  updatedAt: string,
  path: string,
): void {
  if (Date.parse(updatedAt) < Date.parse(createdAt)) {
    fail(path, "不得早于 createdAt");
  }
}

function requireSafeUrl(value: unknown, path: string): string | null {
  if (value === null) {
    return null;
  }

  const result = requireString(value, path);
  if (result !== result.trim()) {
    fail(path, "首尾不得包含空白");
  }

  let parsed: URL;
  try {
    parsed = new URL(result);
  } catch {
    fail(path, "必须是绝对 URL");
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.hostname.length === 0 ||
    parsed.username.length > 0 ||
    parsed.password.length > 0
  ) {
    fail(path, "只允许不含凭据的 http 或 https 绝对 URL");
  }

  return result;
}

function requireVisibleText(value: unknown, path: string): string {
  const result = requireString(value, path);
  if (
    result.replace(/[\s\u200B-\u200D\u2060\uFEFF]/gu, "").length === 0
  ) {
    fail(path, "必须包含可读文字");
  }

  return result;
}

function cloneJsonValue(
  value: unknown,
  path: string,
  depth = 0,
  ancestors = new WeakSet<object>(),
): unknown {
  if (depth > MAX_JSON_DEPTH) {
    fail(path, `JSON 嵌套不得超过 ${MAX_JSON_DEPTH} 层`);
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      fail(path, "数字必须是有限值");
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      fail(path, "JSON 不得包含循环引用");
    }

    ancestors.add(value);
    try {
      return value.map((item, index) =>
        cloneJsonValue(item, `${path}[${index}]`, depth + 1, ancestors),
      );
    } finally {
      ancestors.delete(value);
    }
  }

  if (!isPlainRecord(value)) {
    fail(path, "必须是 JSON 可序列化的值");
  }

  if (ancestors.has(value)) {
    fail(path, "JSON 不得包含循环引用");
  }

  ancestors.add(value);
  try {
    const clone: UnknownRecord = {};
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) {
        fail(`${path}.${key}`, "字段名不安全");
      }

      clone[key] = cloneJsonValue(
        child,
        `${path}.${key}`,
        depth + 1,
        ancestors,
      );
    }
    return clone;
  } finally {
    ancestors.delete(value);
  }
}

function validateContentMark(value: unknown, path: string): void {
  const mark = requireRecord(value, path);
  const keys = Object.keys(mark);
  if (
    !keys.every((key) => CONTENT_MARK_KEYS.includes(
      key as (typeof CONTENT_MARK_KEYS)[number],
    ))
  ) {
    const invalidKey = keys.find(
      (key) =>
        !CONTENT_MARK_KEYS.includes(
          key as (typeof CONTENT_MARK_KEYS)[number],
        ),
    );
    fail(`${path}.${invalidKey ?? "unknown"}`, "存在不支持的字段");
  }

  requireNonEmptyString(mark.type, `${path}.type`);
  if (Object.hasOwn(mark, "attrs")) {
    const attrs = requireRecord(mark.attrs, `${path}.attrs`);
    validateSafeHref(attrs, `${path}.attrs`);
  }
}

function validateSafeHref(attrs: UnknownRecord, path: string): void {
  if (Object.hasOwn(attrs, "href")) {
    requireSafeUrl(attrs.href, `${path}.href`);
  }
}

function validateContentNode(
  value: unknown,
  path: string,
  isRoot = false,
): void {
  const node = requireRecord(value, path);
  const keys = Object.keys(node);
  if (
    !keys.every((key) =>
      CONTENT_NODE_KEYS.includes(
        key as (typeof CONTENT_NODE_KEYS)[number],
      ),
    )
  ) {
    const invalidKey = keys.find(
      (key) =>
        !CONTENT_NODE_KEYS.includes(
          key as (typeof CONTENT_NODE_KEYS)[number],
        ),
    );
    fail(`${path}.${invalidKey ?? "unknown"}`, "存在不支持的字段");
  }

  const type = requireNonEmptyString(node.type, `${path}.type`);
  if (isRoot && type !== "doc") {
    fail(`${path}.type`, "根节点类型必须是 doc");
  }
  if (!isRoot && type === "doc") {
    fail(`${path}.type`, "doc 只能作为根节点");
  }

  if (type === "text") {
    requireString(node.text, `${path}.text`);
    if (Object.hasOwn(node, "content")) {
      fail(`${path}.content`, "文本节点不得包含子节点");
    }
  } else if (Object.hasOwn(node, "text")) {
    fail(`${path}.text`, "只有文本节点可以包含 text");
  }

  if (Object.hasOwn(node, "attrs")) {
    const attrs = requireRecord(node.attrs, `${path}.attrs`);
    validateSafeHref(attrs, `${path}.attrs`);
  }

  if (Object.hasOwn(node, "marks")) {
    const marks = requireArray(node.marks, `${path}.marks`);
    marks.forEach((mark, index) =>
      validateContentMark(mark, `${path}.marks[${index}]`),
    );
  }

  if (Object.hasOwn(node, "content")) {
    const content = requireArray(node.content, `${path}.content`);
    content.forEach((child, index) =>
      validateContentNode(child, `${path}.content[${index}]`),
    );
  } else if (isRoot) {
    fail(`${path}.content`, "根节点必须包含 content 数组");
  }
}

function cloneContentJson(value: unknown, path: string): Article["contentJson"] {
  const clone = cloneJsonValue(value, path);
  validateContentNode(clone, path, true);

  try {
    const document = ARTICLE_DOCUMENT_SCHEMA.nodeFromJSON(clone);
    document.check();
  } catch {
    fail(path, "不符合当前文章文档结构");
  }

  return clone as Article["contentJson"];
}

function getProseMirrorNodeSize(node: Article["contentJson"]): number {
  if (node.type === "text") {
    return node.text?.length ?? 0;
  }

  if (!node.content) {
    return 1;
  }

  const contentSize = node.content.reduce(
    (total, child) => total + getProseMirrorNodeSize(child),
    0,
  );
  return contentSize + 2;
}

function getDocumentContentSize(document: Article["contentJson"]): number {
  return (
    document.content?.reduce(
      (total, child) => total + getProseMirrorNodeSize(child),
      0,
    ) ?? 0
  );
}

export function validateArticleValue(
  value: unknown,
  path = "$.article",
): Article {
  const article = requireRecord(value, path);
  requireExactKeys(article, ARTICLE_KEYS, path);

  const id = requireNormalizedIdentifier(article.id, `${path}.id`);
  const title = requireVisibleText(article.title, `${path}.title`).trim();
  const sourceUrl = requireSafeUrl(article.sourceUrl, `${path}.sourceUrl`);
  const language = requireString(article.language, `${path}.language`);
  if (!ARTICLE_LANGUAGES.has(language as ArticleLanguage)) {
    fail(`${path}.language`, "语言类型不受支持");
  }

  const contentJson = cloneContentJson(
    article.contentJson,
    `${path}.contentJson`,
  );
  const plainText = requireVisibleText(article.plainText, `${path}.plainText`);
  const contentVersion = requireInteger(
    article.contentVersion,
    `${path}.contentVersion`,
    1,
  );
  const schemaVersion = requireInteger(
    article.schemaVersion,
    `${path}.schemaVersion`,
    1,
  );
  if (schemaVersion !== ARTICLE_SCHEMA_VERSION) {
    fail(
      `${path}.schemaVersion`,
      `只支持版本 ${ARTICLE_SCHEMA_VERSION}`,
    );
  }

  const createdAt = requireIsoUtc(article.createdAt, `${path}.createdAt`);
  const updatedAt = requireIsoUtc(article.updatedAt, `${path}.updatedAt`);
  requireTimestampOrder(createdAt, updatedAt, `${path}.updatedAt`);

  return {
    id,
    title,
    sourceUrl,
    language: language as ArticleLanguage,
    contentJson,
    plainText,
    contentVersion,
    schemaVersion,
    createdAt,
    updatedAt,
  };
}

const HIGHLIGHT_OPTIONAL_KEYS = ["note"] as const;

export function validateHighlightValue(
  value: unknown,
  path = "$.highlight",
): Highlight {
  const highlight = requireRecord(value, path);
  requireExactKeys(highlight, HIGHLIGHT_KEYS, path, HIGHLIGHT_OPTIONAL_KEYS);

  const id = requireNormalizedIdentifier(highlight.id, `${path}.id`);
  const articleId = requireNormalizedIdentifier(
    highlight.articleId,
    `${path}.articleId`,
  );
  const kind = requireString(highlight.kind, `${path}.kind`);
  if (!HIGHLIGHT_KINDS.has(kind as HighlightKind)) {
    fail(`${path}.kind`, "高亮类型不受支持");
  }

  const from = requireInteger(highlight.from, `${path}.from`, 0);
  const to = requireInteger(highlight.to, `${path}.to`, 1);
  if (from >= to) {
    fail(`${path}.to`, "必须大于 from");
  }

  const selectedText = requireVisibleText(
    highlight.selectedText,
    `${path}.selectedText`,
  );
  const prefixText = requireString(
    highlight.prefixText,
    `${path}.prefixText`,
  );
  const suffixText = requireString(
    highlight.suffixText,
    `${path}.suffixText`,
  );
  const articleContentVersion = requireInteger(
    highlight.articleContentVersion,
    `${path}.articleContentVersion`,
    1,
  );
  const createdAt = requireIsoUtc(
    highlight.createdAt,
    `${path}.createdAt`,
  );
  const updatedAt = requireIsoUtc(
    highlight.updatedAt,
    `${path}.updatedAt`,
  );
  requireTimestampOrder(createdAt, updatedAt, `${path}.updatedAt`);

  const note = Object.hasOwn(highlight, "note")
    ? requireString(highlight.note, `${path}.note`)
    : undefined;

  return {
    id,
    articleId,
    kind: kind as HighlightKind,
    from,
    to,
    selectedText,
    prefixText,
    suffixText,
    ...(note !== undefined ? { note } : {}),
    articleContentVersion,
    createdAt,
    updatedAt,
  };
}

export function validateSettingValue(
  value: unknown,
  path = "$.setting",
): AppSetting {
  const setting = requireRecord(value, path);
  requireExactKeys(setting, SETTING_KEYS, path);

  const key = requireNormalizedIdentifier(setting.key, `${path}.key`);
  const settingValue = cloneJsonValue(setting.value, `${path}.value`);
  const schemaVersion = requireInteger(
    setting.schemaVersion,
    `${path}.schemaVersion`,
    1,
  );
  const updatedAt = requireIsoUtc(setting.updatedAt, `${path}.updatedAt`);

  return {
    key,
    value: settingValue,
    schemaVersion,
    updatedAt,
  };
}

function validateUniqueIds<T>(
  values: readonly T[],
  getId: (value: T) => string,
  path: string,
): void {
  const ids = new Set<string>();
  values.forEach((value, index) => {
    const id = getId(value);
    if (ids.has(id)) {
      fail(`${path}[${index}]`, `ID ${id} 重复`);
    }
    ids.add(id);
  });
}

function validateBackupRelations(
  articles: readonly Article[],
  highlights: readonly Highlight[],
): void {
  const articleMap = new Map(
    articles.map((article) => [article.id, article]),
  );
  const highlightsByArticle = new Map<string, Highlight[]>();

  highlights.forEach((highlight, index) => {
    const article = articleMap.get(highlight.articleId);
    if (!article) {
      fail(
        `$.highlights[${index}].articleId`,
        "引用的文章不存在",
      );
    }
    if (highlight.articleContentVersion !== article.contentVersion) {
      fail(
        `$.highlights[${index}].articleContentVersion`,
        "与文章内容版本不一致",
      );
    }

    const contentSize = getDocumentContentSize(article.contentJson);
    if (highlight.to > contentSize) {
      fail(
        `$.highlights[${index}].to`,
        "超出文章文档位置范围",
      );
    }

    const group = highlightsByArticle.get(highlight.articleId) ?? [];
    group.push(highlight);
    highlightsByArticle.set(highlight.articleId, group);
  });

  for (const group of highlightsByArticle.values()) {
    const sorted = [...group].sort(
      (left, right) => left.from - right.from || left.to - right.to,
    );
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1];
      const current = sorted[index];
      if (previous && current && current.from < previous.to) {
        fail(
          "$.highlights",
          `文章 ${current.articleId} 中的高亮 ${current.id} 与 ${previous.id} 重叠`,
        );
      }
    }
  }
}

export function validateBackupValue(value: unknown): BackupFile {
  const backup = requireRecord(value, "$");
  requireExactKeys(backup, BACKUP_KEYS, "$");

  const formatVersion = requireInteger(
    backup.formatVersion,
    "$.formatVersion",
    1,
  );
  if (formatVersion !== 1 && formatVersion !== BACKUP_FORMAT_VERSION) {
    fail(
      "$.formatVersion",
      `只支持版本 1 或 ${BACKUP_FORMAT_VERSION}`,
    );
  }

  const exportedAt = requireIsoUtc(backup.exportedAt, "$.exportedAt");
  const articleValues = requireArray(backup.articles, "$.articles");
  const highlightValues = requireArray(
    backup.highlights,
    "$.highlights",
  );
  const settingValues = requireArray(backup.settings, "$.settings");

  const articles = articleValues.map((article, index) =>
    validateArticleValue(article, `$.articles[${index}]`),
  );
  const highlights = highlightValues.map((highlight, index) =>
    validateHighlightValue(highlight, `$.highlights[${index}]`),
  );
  const settings = settingValues.map((setting, index) =>
    validateSettingValue(setting, `$.settings[${index}]`),
  );

  validateUniqueIds(articles, (article) => article.id, "$.articles");
  validateUniqueIds(
    highlights,
    (highlight) => highlight.id,
    "$.highlights",
  );
  validateUniqueIds(settings, (setting) => setting.key, "$.settings");
  validateBackupRelations(articles, highlights);

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt,
    articles,
    highlights,
    settings,
  };
}

export function parseBackupJson(text: string): BackupPreview {
  if (typeof text !== "string" || text.trim().length === 0) {
    fail("$", "备份文件为空");
  }

  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    fail("$", "不是有效的 JSON");
  }

  const backup = validateBackupValue(value);
  return {
    backup,
    articleCount: backup.articles.length,
    highlightCount: backup.highlights.length,
    settingCount: backup.settings.length,
    exportedAt: backup.exportedAt,
  };
}
