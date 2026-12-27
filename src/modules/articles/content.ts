import type { JSONContent } from "@tiptap/core";
import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "a",
  "b",
  "blockquote",
  "br",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "i",
  "img",
  "li",
  "ol",
  "p",
  "strong",
  "ul",
];

export interface ImportedArticleContent {
  contentJson: JSONContent;
  plainText: string;
  sanitizedHtml: string;
}

export interface ArticleClipboardContent {
  html: string;
  text: string;
}

type TiptapMark = NonNullable<JSONContent["marks"]>[number];

function appendMark(
  marks: TiptapMark[],
  mark: TiptapMark,
): TiptapMark[] {
  const alreadyPresent = marks.some(
    (existing) =>
      existing.type === mark.type &&
      JSON.stringify(existing.attrs ?? {}) === JSON.stringify(mark.attrs ?? {}),
  );
  return alreadyPresent ? marks : [...marks, mark];
}

/**
 * 判断链接是否是可以保留在文章正文中的绝对 HTTP(S) URL。
 */
function isSafeArticleLink(value: string): boolean {
  try {
    const url = new URL(value);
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
 * 判断图片链接是否是可以保留的安全 HTTP(S) URL 或 Base64 Data URL。
 */
export function isSafeImageUrl(value: string): boolean {
  if (!value) {
    return false;
  }

  if (
    /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/iu.test(
      value,
    )
  ) {
    return true;
  }

  try {
    const url = new URL(value);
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
 * 清洗来自剪贴板的不可信 HTML，仅保留受支持的排版元素与图片。
 */
export function sanitizeArticleHtml(input: string): string {
  const sanitized = DOMPurify.sanitize(input, {
    ALLOWED_ATTR: ["href", "src", "alt", "title"],
    ALLOWED_TAGS,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    KEEP_CONTENT: true,
  });
  const template = document.createElement("template");
  template.innerHTML = sanitized;

  template.content.querySelectorAll("a").forEach((link) => {
    const href = link.getAttribute("href")?.trim() ?? "";

    if (!isSafeArticleLink(href)) {
      link.replaceWith(...Array.from(link.childNodes));
      return;
    }

    link.setAttribute("href", new URL(href).toString());
  });

  template.content.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src")?.trim() ?? "";

    if (!isSafeImageUrl(src)) {
      img.remove();
      return;
    }

    if (src.startsWith("http://") || src.startsWith("https://")) {
      img.setAttribute("src", new URL(src).toString());
    }
  });

  return template.innerHTML;
}

function appendInlineContent(
  element: ParentNode,
  marks: TiptapMark[] = [],
): JSONContent[] {
  const content: JSONContent[] = [];

  element.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent ?? "";
      if (text !== "") {
        const textNode: JSONContent = { type: "text", text };
        if (marks.length > 0) {
          textNode.marks = marks;
        }
        content.push(textNode);
      }
      return;
    }

    if (!(child instanceof HTMLElement)) {
      return;
    }

    const tagName = child.tagName.toLowerCase();
    if (tagName === "br") {
      content.push({ type: "hardBreak" });
      return;
    }

    if (tagName === "strong" || tagName === "b") {
      content.push(
        ...appendInlineContent(
          child,
          appendMark(marks, { type: "bold" }),
        ),
      );
      return;
    }

    if (tagName === "em" || tagName === "i") {
      content.push(
        ...appendInlineContent(
          child,
          appendMark(marks, { type: "italic" }),
        ),
      );
      return;
    }

    if (tagName === "a") {
      const href = child.getAttribute("href");
      if (href && isSafeArticleLink(href)) {
        content.push(
          ...appendInlineContent(
            child,
            appendMark(marks, {
              type: "link",
              attrs: { href },
            }),
          ),
        );
      } else {
        content.push(...appendInlineContent(child, marks));
      }
      return;
    }

    content.push(...appendInlineContent(child, marks));
  });

  return content;
}

function withOptionalContent(
  type: string,
  content: JSONContent[],
  attrs?: Record<string, unknown>,
): JSONContent {
  const node: JSONContent = { type };
  if (attrs) {
    node.attrs = attrs;
  }
  if (content.length > 0) {
    node.content = content;
  }
  return node;
}

function createParagraph(element: ParentNode): JSONContent {
  return withOptionalContent("paragraph", appendInlineContent(element));
}

function createListItem(element: HTMLElement): JSONContent {
  const content: JSONContent[] = [];
  let pendingInline: Node[] = [];

  const flushInline = (): void => {
    if (pendingInline.length === 0) {
      return;
    }

    const wrapper = document.createElement("span");
    pendingInline.forEach((node) => wrapper.append(node.cloneNode(true)));
    const inlineContent = appendInlineContent(wrapper);
    if (
      inlineContent.length > 0 &&
      !inlineContent.every(
        (node) => node.type === "text" && /^\s*$/.test(node.text ?? ""),
      )
    ) {
      content.push(withOptionalContent("paragraph", inlineContent));
    }
    pendingInline = [];
  };

  element.childNodes.forEach((child) => {
    if (
      child instanceof HTMLElement &&
      (child.tagName.toLowerCase() === "ul" ||
        child.tagName.toLowerCase() === "ol")
    ) {
      flushInline();
      content.push(createList(child));
      return;
    }

    if (
      child instanceof HTMLElement &&
      (child.tagName.toLowerCase() === "p" ||
        /^h[1-6]$/.test(child.tagName.toLowerCase()) ||
        child.tagName.toLowerCase() === "blockquote")
    ) {
      flushInline();
      if (child.tagName.toLowerCase() === "blockquote") {
        content.push(createBlockquote(child));
      } else {
        content.push(createParagraph(child));
      }
      return;
    }

    pendingInline.push(child);
  });
  flushInline();

  if (content.length === 0 || content[0]?.type !== "paragraph") {
    content.unshift({ type: "paragraph" });
  }

  return withOptionalContent("listItem", content);
}

function createList(element: HTMLElement): JSONContent {
  const tagName = element.tagName.toLowerCase();
  const items = Array.from(element.children)
    .filter((child) => child.tagName.toLowerCase() === "li")
    .map((child) => createListItem(child as HTMLElement));

  if (tagName === "ol") {
    return withOptionalContent("orderedList", items, { start: 1 });
  }
  return withOptionalContent("bulletList", items);
}

function createBlockquote(element: HTMLElement): JSONContent {
  const content = parseBlockContent(element);
  if (content.length === 0) {
    content.push({ type: "paragraph" });
  }
  return withOptionalContent("blockquote", content);
}

function parseImageElement(element: HTMLElement): JSONContent | null {
  const src = element.getAttribute("src")?.trim() ?? "";
  if (!src || !isSafeImageUrl(src)) {
    return null;
  }
  const attrs: Record<string, unknown> = { src };
  const alt = element.getAttribute("alt")?.trim();
  if (alt) {
    attrs.alt = alt;
  }
  const title = element.getAttribute("title")?.trim();
  if (title) {
    attrs.title = title;
  }
  return { type: "image", attrs };
}

function parseParagraphWithImages(element: HTMLElement): JSONContent[] {
  const imgElements = element.querySelectorAll("img");
  if (imgElements.length === 0) {
    return [createParagraph(element)];
  }

  const blocks: JSONContent[] = [];
  let pendingNodes: Node[] = [];

  const flushInlineToParagraph = () => {
    if (pendingNodes.length === 0) {
      return;
    }
    const span = document.createElement("span");
    pendingNodes.forEach((node) => span.append(node.cloneNode(true)));
    const inlineContent = appendInlineContent(span);
    if (
      inlineContent.length > 0 &&
      !inlineContent.every(
        (node) => node.type === "text" && /^\s*$/.test(node.text ?? ""),
      )
    ) {
      blocks.push(withOptionalContent("paragraph", inlineContent));
    }
    pendingNodes = [];
  };

  element.childNodes.forEach((child) => {
    if (child instanceof HTMLElement && child.tagName.toLowerCase() === "img") {
      flushInlineToParagraph();
      const imgNode = parseImageElement(child);
      if (imgNode) {
        blocks.push(imgNode);
      }
    } else {
      pendingNodes.push(child);
    }
  });
  flushInlineToParagraph();

  return blocks;
}

function parseBlockElement(element: HTMLElement): JSONContent | JSONContent[] | null {
  const tagName = element.tagName.toLowerCase();

  if (/^h[1-6]$/.test(tagName)) {
    return withOptionalContent("heading", appendInlineContent(element), {
      level: Number(tagName.slice(1)),
    });
  }
  if (tagName === "p") {
    return parseParagraphWithImages(element);
  }
  if (tagName === "img") {
    return parseImageElement(element);
  }
  if (tagName === "blockquote") {
    return createBlockquote(element);
  }
  if (tagName === "ul" || tagName === "ol") {
    return createList(element);
  }

  return null;
}

function parseBlockContent(element: ParentNode): JSONContent[] {
  const blocks: JSONContent[] = [];
  let pendingInline: Node[] = [];

  const flushInline = (): void => {
    if (pendingInline.length === 0) {
      return;
    }

    const wrapper = document.createElement("span");
    pendingInline.forEach((node) => wrapper.append(node.cloneNode(true)));
    const inlineContent = appendInlineContent(wrapper);
    if (
      inlineContent.length > 0 &&
      !inlineContent.every(
        (node) => node.type === "text" && /^\s*$/.test(node.text ?? ""),
      )
    ) {
      blocks.push(withOptionalContent("paragraph", inlineContent));
    }
    pendingInline = [];
  };

  element.childNodes.forEach((child) => {
    if (child instanceof HTMLElement) {
      const block = parseBlockElement(child);
      if (block) {
        flushInline();
        if (Array.isArray(block)) {
          blocks.push(...block);
        } else {
          blocks.push(block);
        }
        return;
      }
    }

    pendingInline.push(child);
  });
  flushInline();

  return blocks;
}

function sanitizedHtmlToTiptapJson(sanitizedHtml: string): JSONContent {
  const template = document.createElement("template");
  template.innerHTML = sanitizedHtml;

  return {
    type: "doc",
    content: parseBlockContent(template.content),
  };
}

/**
 * 将 HTML 安全地转换为 Tiptap JSON；调用方可以直接传入不可信输入。
 */
export function htmlToTiptapJson(input: string): JSONContent {
  return sanitizedHtmlToTiptapJson(sanitizeArticleHtml(input));
}

/**
 * 将纯文本转换为段落和硬换行组成的 Tiptap JSON。
 */
export function plainTextToTiptapJson(input: string): JSONContent {
  if (input === "") {
    return { type: "doc", content: [] };
  }

  const normalized = input.replace(/\r\n?/g, "\n");
  const paragraphs = normalized.split(/\n{2,}/).map((paragraphText) => {
    const lines = paragraphText.split("\n");
    const content: JSONContent[] = [];

    lines.forEach((line, index) => {
      if (index > 0) {
        content.push({ type: "hardBreak" });
      }
      if (line !== "") {
        content.push({ type: "text", text: line });
      }
    });

    return withOptionalContent("paragraph", content);
  });

  return { type: "doc", content: paragraphs };
}

function nodeToPlainText(node: JSONContent): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (node.type === "hardBreak") {
    return "\n";
  }
  if (node.type === "image") {
    const alt =
      typeof node.attrs?.alt === "string" ? node.attrs.alt.trim() : "";
    return alt ? `[图片: ${alt}]` : "[图片]";
  }

  const content = node.content ?? [];
  if (node.type === "doc") {
    return content.map(nodeToPlainText).join("\n");
  }
  if (
    node.type === "blockquote" ||
    node.type === "bulletList" ||
    node.type === "orderedList" ||
    node.type === "listItem"
  ) {
    return content.map(nodeToPlainText).join("\n");
  }

  return content.map(nodeToPlainText).join("");
}

/**
 * 从受支持的 Tiptap JSON 提取适合搜索和语言判断的纯文本。
 */
export function tiptapJsonToPlainText(contentJson: JSONContent): string {
  return nodeToPlainText(contentJson)
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 完成一次文章正文导入，返回唯一应当继续传递给预览和存储层的内容。
 */
export function importArticleContent(
  input: string | ArticleClipboardContent,
): ImportedArticleContent {
  const html = typeof input === "string" ? input : input.html;
  const plainTextFallback = typeof input === "string" ? input : input.text;
  const looksLikeHtml =
    typeof input !== "string"
      ? html.trim() !== ""
      : /<\/?[a-z][^>]*>/i.test(html);

  if (!looksLikeHtml) {
    const contentJson = plainTextToTiptapJson(plainTextFallback);
    return {
      contentJson,
      plainText: tiptapJsonToPlainText(contentJson),
      sanitizedHtml: "",
    };
  }

  const sanitizedHtml = sanitizeArticleHtml(html);
  const contentJson = sanitizedHtmlToTiptapJson(sanitizedHtml);
  const plainText = tiptapJsonToPlainText(contentJson);

  if (plainText === "" && plainTextFallback !== "") {
    const fallbackContentJson = plainTextToTiptapJson(plainTextFallback);
    return {
      contentJson: fallbackContentJson,
      plainText: tiptapJsonToPlainText(fallbackContentJson),
      sanitizedHtml: "",
    };
  }

  return {
    contentJson,
    plainText,
    sanitizedHtml,
  };
}
