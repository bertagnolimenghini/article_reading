import {
  detectArticleLanguage,
  isSafeSourceUrl,
  normalizeArticleTitle,
  normalizeSourceUrl,
  suggestArticleTitle,
} from "../../src/modules/articles";

describe("文章元数据", () => {
  it.each([
    ["这是一篇中文文章。", "zh"],
    ["This is an English article.", "en"],
    ["这篇文章 explains both languages。", "mixed"],
    ["12345 !?", "unknown"],
    ["使用 API 阅读文章", "zh"],
  ] as const)("判断 %s 的语言为 %s", (input, expected) => {
    expect(detectArticleLanguage(input)).toBe(expected);
  });

  it("规范化标题并保留空白标题为空，以便表单拒绝保存", () => {
    expect(normalizeArticleTitle("  Article\u200B   title  ")).toBe(
      "Article title",
    );
    expect(normalizeArticleTitle(" \n\t ")).toBe("");
    expect(normalizeArticleTitle("\u200B\u2060\uFEFF")).toBe("");
  });

  it("只用正文首个非空行建议标题，不生成默认回退", () => {
    expect(
      suggestArticleTitle("\n  第一行\u200B  \n第二行"),
    ).toBe("第一行");
    expect(suggestArticleTitle(" \n\u200B\n")).toBe("");
    expect(suggestArticleTitle("123456", 4)).toBe("1234");
  });

  it("只接受可选的无凭据 HTTP(S) 来源地址", () => {
    expect(isSafeSourceUrl(null)).toBe(true);
    expect(isSafeSourceUrl(" https://example.com/article ")).toBe(true);
    expect(isSafeSourceUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeSourceUrl("https://user:secret@example.com")).toBe(false);
    expect(normalizeSourceUrl("https://example.com/article")).toBe(
      "https://example.com/article",
    );
    expect(normalizeSourceUrl(" ")).toBeNull();
    expect(() => normalizeSourceUrl("file:///private/article")).toThrow(
      "http 或 https",
    );
  });
});
