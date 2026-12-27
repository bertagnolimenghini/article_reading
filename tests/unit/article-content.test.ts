import {
  htmlToTiptapJson,
  importArticleContent,
  sanitizeArticleHtml,
} from "../../src/modules/articles";

describe("文章内容导入", () => {
  it("保留受支持格式并移除危险内容", () => {
    const sanitized = sanitizeArticleHtml(`
      <h1 style="color: red">标题</h1>
      <p onclick="alert(1)">
        <strong>粗体</strong><em>斜体</em><br>
        <a href="https://example.com/path">安全链接</a>
        <a href="javascript:alert(1)">危险链接</a>
        <img src="x" onerror="alert(1)">
      </p>
      <blockquote>引用</blockquote>
      <ul><li>项目</li></ul>
      <script>alert(1)</script>
      <style>body { display: none }</style>
    `);
    const template = document.createElement("template");
    template.innerHTML = sanitized;

    expect(template.content.querySelector("h1")?.getAttribute("style")).toBeNull();
    expect(template.content.querySelector("p")?.getAttribute("onclick")).toBeNull();
    expect(template.content.querySelector("strong")?.textContent).toBe("粗体");
    expect(template.content.querySelector("em")?.textContent).toBe("斜体");
    expect(template.content.querySelector("br")).not.toBeNull();
    expect(template.content.querySelector("blockquote")?.textContent).toBe("引用");
    expect(template.content.querySelector("li")?.textContent).toBe("项目");
    expect(template.content.querySelector("img")).toBeNull();
    expect(template.content.querySelector("script")).toBeNull();
    expect(template.content.querySelector("style")).toBeNull();

    const links = template.content.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("https://example.com/path");
    expect(template.content.textContent).toContain("危险链接");
  });

  it("把结构化 HTML 转换成 Tiptap JSON 和纯文本", () => {
    const result = importArticleContent(`
      <h2>Reading <em>notes</em></h2>
      <p>Hello<br><a href="https://example.com">world</a>.</p>
      <ol><li><strong>First</strong></li></ol>
    `);

    expect(result.contentJson.content?.map((node) => node.type)).toEqual([
      "heading",
      "paragraph",
      "orderedList",
    ]);
    expect(result.contentJson.content?.[0]).toMatchObject({
      type: "heading",
      attrs: { level: 2 },
      content: [
        { type: "text", text: "Reading " },
        {
          type: "text",
          text: "notes",
          marks: [{ type: "italic" }],
        },
      ],
    });
    expect(result.contentJson.content?.[1]?.content).toEqual([
      { type: "text", text: "Hello" },
      { type: "hardBreak" },
      {
        type: "text",
        text: "world",
        marks: [
          {
            type: "link",
            attrs: { href: "https://example.com/" },
          },
        ],
      },
      { type: "text", text: "." },
    ]);
    expect(result.plainText).toBe("Reading notes\nHello\nworld.\nFirst");
  });

  it("保留 h1 到 h6 的完整标题层级", () => {
    const result = importArticleContent({
      html: `
        <h1>一级</h1>
        <h2>二级</h2>
        <h3>三级</h3>
        <h4>四级</h4>
        <h5>五级</h5>
        <h6>六级</h6>
      `,
      text: "一级\n二级\n三级\n四级\n五级\n六级",
    });

    expect(
      result.contentJson.content?.map((node) => ({
        type: node.type,
        level: node.attrs?.level,
      })),
    ).toEqual([
      { type: "heading", level: 1 },
      { type: "heading", level: 2 },
      { type: "heading", level: 3 },
      { type: "heading", level: 4 },
      { type: "heading", level: 5 },
      { type: "heading", level: 6 },
    ]);
    expect(result.sanitizedHtml).toContain("<h6>六级</h6>");
  });

  it("为纯文本提供段落与硬换行回退", () => {
    const result = importArticleContent("第一行\n第二行\n\nSecond paragraph");

    expect(result.sanitizedHtml).toBe("");
    expect(result.contentJson).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "第一行" },
            { type: "hardBreak" },
            { type: "text", text: "第二行" },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Second paragraph" }],
        },
      ],
    });
    expect(result.plainText).toBe("第一行\n第二行\nSecond paragraph");
  });

  it("剪贴板同时提供两种格式时优先 HTML，并在 HTML 为空时回退", () => {
    const formatted = importArticleContent({
      html: "<p><strong>Formatted</strong></p>",
      text: "Plain fallback",
    });
    expect(formatted.contentJson.content?.[0]?.content?.[0]).toMatchObject({
      type: "text",
      text: "Formatted",
      marks: [{ type: "bold" }],
    });

    const fallback = importArticleContent({
      html: '<img src="not-supported.png">',
      text: "Visible text",
    });
    expect(fallback.sanitizedHtml).toBe("");
    expect(fallback.plainText).toBe("Visible text");
  });

  it("公开的 HTML 转换帮助函数也会先执行清洗", () => {
    const content = htmlToTiptapJson(
      '<p>正文<img src="x"><a href="data:text/html,bad">链接</a></p>',
    );

    expect(JSON.stringify(content)).not.toContain("image");
    expect(JSON.stringify(content)).not.toContain("link");
    expect(JSON.stringify(content)).toContain("正文");
    expect(JSON.stringify(content)).toContain("链接");
  });

  it("保留合法图片与 base64 图片，并解析为 image 块", () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const html = `
      <p>前置段落</p>
      <p><img src="https://example.com/photo.jpg" alt="示例图" title="标题"></p>
      <img src="${dataUrl}" alt="Base64图片">
    `;
    const result = importArticleContent(html);

    expect(result.contentJson.content).toHaveLength(3);
    expect(result.contentJson.content?.[0]).toMatchObject({
      type: "paragraph",
      content: [{ type: "text", text: "前置段落" }],
    });
    expect(result.contentJson.content?.[1]).toMatchObject({
      type: "image",
      attrs: {
        src: "https://example.com/photo.jpg",
        alt: "示例图",
        title: "标题",
      },
    });
    expect(result.contentJson.content?.[2]).toMatchObject({
      type: "image",
      attrs: {
        src: dataUrl,
        alt: "Base64图片",
      },
    });
    expect(result.plainText).toContain("[图片: 示例图]");
    expect(result.plainText).toContain("[图片: Base64图片]");
  });
});
