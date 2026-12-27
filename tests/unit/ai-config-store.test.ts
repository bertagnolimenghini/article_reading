import { beforeEach, describe, expect, it } from "vitest";

import {
  AI_CONFIG_STORAGE_KEY,
  AI_PROVIDER_PRESETS,
  DEFAULT_AI_CONFIG,
  formatExtraHeadersText,
  LocalAiConfigStore,
  normalizeAiBaseUrl,
  parseExtraHeadersText,
  resolveChatCompletionsUrl,
} from "../../src/integrations/security/ai-config-store";

describe("多服务商 AI 接口配置（AiConfigStore）", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("默认使用 DeepSeek，并包含 OpenCode Go 等常见 OpenAI 兼容预设", () => {
    const store = new LocalAiConfigStore();
    expect(store.getConfig()).toEqual(DEFAULT_AI_CONFIG);
    expect(AI_PROVIDER_PRESETS.some((p) => p.id === "deepseek")).toBe(true);
    expect(AI_PROVIDER_PRESETS.some((p) => p.id === "opencode-go")).toBe(true);
    expect(AI_PROVIDER_PRESETS.some((p) => p.id === "opencode-zen")).toBe(true);
    expect(AI_PROVIDER_PRESETS.some((p) => p.id === "custom")).toBe(true);
  });

  it("智能拼接 /chat/completions 且不重复追加", () => {
    expect(resolveChatCompletionsUrl("https://api.deepseek.com")).toBe(
      "https://api.deepseek.com/chat/completions",
    );
    expect(resolveChatCompletionsUrl("https://opencode.ai/zen/go/v1/")).toBe(
      "https://opencode.ai/zen/go/v1/chat/completions",
    );
    expect(
      resolveChatCompletionsUrl("https://opencode.ai/zen/go/v1/chat/completions"),
    ).toBe("https://opencode.ai/zen/go/v1/chat/completions");
    expect(resolveChatCompletionsUrl("http://127.0.0.1:11434/v1")).toBe(
      "http://127.0.0.1:11434/v1/chat/completions",
    );
  });

  it("拒绝不安全的远端 http 或非网址协议", () => {
    expect(() => normalizeAiBaseUrl("http://api.example.com/v1")).toThrowError(
      "必须使用 https://",
    );
    expect(() => normalizeAiBaseUrl("javascript:alert(1)")).toThrowError(
      "必须使用 https://",
    );
    expect(() => normalizeAiBaseUrl("")).toThrowError("请填写 AI 接口地址");
  });

  it("解析自定义请求头并拦截系统保留头与畸形行", () => {
    const headers = parseExtraHeadersText(
      "# comment\nx-opencode-session: ses-123\nX-Title: ArticleReading\n",
    );
    expect(headers).toEqual({
      "x-opencode-session": "ses-123",
      "X-Title": "ArticleReading",
    });
    expect(formatExtraHeadersText(headers)).toBe(
      "x-opencode-session: ses-123\nX-Title: ArticleReading",
    );

    expect(() =>
      parseExtraHeadersText("Authorization: Bearer hack"),
    ).toThrowError("不允许覆盖系统保留请求头");
    expect(() => parseExtraHeadersText("invalid line")).toThrowError(
      "格式不正确",
    );
  });

  it("在 localStorage 中持久化并支持恢复默认 DeepSeek 配置", () => {
    const store = new LocalAiConfigStore();
    const saved = store.saveConfig({
      providerId: "opencode-go",
      baseUrl: "https://opencode.ai/zen/go/v1/",
      model: "deepseek-v4.1-flash",
      extraHeaders: { "x-opencode-session": "my-session-01" },
    });

    expect(saved).toEqual({
      providerId: "opencode-go",
      baseUrl: "https://opencode.ai/zen/go/v1",
      model: "deepseek-v4.1-flash",
      extraHeaders: { "x-opencode-session": "my-session-01" },
    });
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toContain("opencode-go");
    expect(store.getConfig()).toEqual(saved);

    expect(store.resetConfig()).toEqual(DEFAULT_AI_CONFIG);
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toBeNull();
  });
});
