import { beforeEach, describe, expect, it } from "vitest";

import {
  AI_CONFIG_STORAGE_KEY,
  AI_PROVIDER_PRESETS,
  DEFAULT_AI_CONFIG,
  formatExtraHeadersText,
  getOrCreateOpenCodeSessionId,
  LocalAiConfigStore,
  normalizeAiBaseUrl,
  OPENCODE_SESSION_STORAGE_KEY,
  parseExtraHeadersText,
  resolveChatCompletionsUrl,
} from "../../src/integrations/security/ai-config-store";

describe("多服务商 AI 接口配置（AiConfigStore）", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("默认使用 DeepSeek，并使用 OpenCode 官方 /inference/ OpenAI 兼容入口", () => {
    const store = new LocalAiConfigStore();
    expect(store.getConfig()).toEqual(DEFAULT_AI_CONFIG);
    const goPreset = AI_PROVIDER_PRESETS.find((p) => p.id === "opencode-go");
    const zenPreset = AI_PROVIDER_PRESETS.find((p) => p.id === "opencode-zen");
    expect(goPreset?.baseUrl).toBe("https://opencode.ai/inference/go/openai/v1");
    expect(goPreset?.defaultModel).toBe("glm-5.3-flash");
    expect(zenPreset?.baseUrl).toBe("https://opencode.ai/inference/openai/v1");
    expect(AI_PROVIDER_PRESETS.some((p) => p.id === "custom")).toBe(true);
  });

  it("智能拼接 /chat/completions 并自动迁移 OpenCode 旧版/简写路径", () => {
    expect(resolveChatCompletionsUrl("https://api.deepseek.com")).toBe(
      "https://api.deepseek.com/chat/completions",
    );
    expect(resolveChatCompletionsUrl("https://opencode.ai/zen/go/v1/")).toBe(
      "https://opencode.ai/inference/go/openai/v1/chat/completions",
    );
    expect(resolveChatCompletionsUrl("https://opencode.ai/inference/go")).toBe(
      "https://opencode.ai/inference/go/openai/v1/chat/completions",
    );
    expect(
      resolveChatCompletionsUrl("https://opencode.ai/zen/go/v1/chat/completions"),
    ).toBe("https://opencode.ai/inference/go/openai/v1/chat/completions");
    expect(resolveChatCompletionsUrl("https://opencode.ai/zen/v1")).toBe(
      "https://opencode.ai/inference/openai/v1/chat/completions",
    );
    expect(resolveChatCompletionsUrl("http://127.0.0.1:11434/v1")).toBe(
      "http://127.0.0.1:11434/v1/chat/completions",
    );
  });

  it("自动生成并持久化稳定的 OpenCode 会话标识", () => {
    const first = getOrCreateOpenCodeSessionId();
    expect(first).toMatch(/^ses_[A-Za-z0-9_-]{8,64}$/u);
    expect(localStorage.getItem(OPENCODE_SESSION_STORAGE_KEY)).toBe(first);
    expect(getOrCreateOpenCodeSessionId()).toBe(first);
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
      model: "glm-5.3-flash",
      extraHeaders: { "x-opencode-session": "my-session-01" },
    });

    expect(saved).toEqual({
      providerId: "opencode-go",
      baseUrl: "https://opencode.ai/inference/go/openai/v1",
      model: "glm-5.3-flash",
      extraHeaders: { "x-opencode-session": "my-session-01" },
    });
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toContain("opencode-go");
    expect(store.getConfig()).toEqual(saved);

    expect(store.resetConfig()).toEqual(DEFAULT_AI_CONFIG);
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toBeNull();
  });
});
