import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ApiKeyStore } from "../../shared/ports/api-key-store";
import { DeepSeekTranslator } from "./deepseek-translator";

function createKeyStore(value: string | null): ApiKeyStore {
  return {
    clearKey: vi.fn(),
    getKey: vi.fn().mockResolvedValue(value),
    hasKey: vi.fn().mockResolvedValue(Boolean(value)),
    setKey: vi.fn(),
  };
}

describe("DeepSeekTranslator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("throws error when api key is not configured", async () => {
    const translator = new DeepSeekTranslator(createKeyStore(null));

    await expect(translator.translate("prefix", "selected", "suffix")).rejects.toThrowError(
      "未配置 AI API 密钥，请先在“设置”页面填写。",
    );
  });

  it("reads the runtime key, sends correct payload and returns content", async () => {
    const keyStore = createKeyStore("test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "翻译结果",
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.translate("前", "中", "后");

    expect(result).toBe("翻译结果");
    expect(keyStore.getKey).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (!call) {
      throw new Error("fetch 调用记录不存在");
    }
    const [url, options] = call;
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(options.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-key",
    });

    const body = JSON.parse(options.body as string);
    expect(body.model).toBe("deepseek-v4-flash");
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0]).toEqual({
      role: "system",
      content:
        "结合语境翻译【划线】。单词输出：[音标] 词性. 释义；短语输出：词性. 释义（可省略音标）；句子输出译文。严禁废话。",
    });
    expect(body.messages[1]).toEqual({
      role: "user",
      content: "语境：前【中】后",
    });
    expect(body.max_tokens).toBeUndefined();
  });

  it("reads the key again for every request", async () => {
    const keyStore = createKeyStore("first-key");
    vi.mocked(keyStore.getKey)
      .mockResolvedValueOnce("first-key")
      .mockResolvedValueOnce("replacement-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "结果" } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const translator = new DeepSeekTranslator(keyStore);

    await translator.translate("a", "b", "c");
    await translator.translate("a", "b", "c");

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual(expect.objectContaining({
      Authorization: "Bearer first-key",
    }));
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual(expect.objectContaining({
      Authorization: "Bearer replacement-key",
    }));
  });

  it("handles 401 unauthorized", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      }),
    );

    const translator = new DeepSeekTranslator(createKeyStore("test-key"));
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "密钥无效或无权限，请检查配置。",
    );
  });

  it("handles network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network Error")),
    );

    const translator = new DeepSeekTranslator(createKeyStore("test-key"));
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "连接 DeepSeek（默认） API 失败",
    );
  });

  it("explainWord parses phonetic and meaning correctly", async () => {
    const keyStore = createKeyStore("test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "[ˈfæsɪneɪtɪŋ] adj. 极有趣的；引人入胜的",
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.explainWord("fascinating", "This is fascinating.");

    expect(result.phonetic).toBe("ˈfæsɪneɪtɪŋ");
    expect(result.meaning).toBe("adj. 极有趣的；引人入胜的");
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (!call) {
      throw new Error("fetch 调用记录不存在");
    }
    const body = JSON.parse(call[1].body as string);
    expect(body.model).toBe("deepseek-v4-flash");
    expect(body.max_tokens).toBeUndefined();
  });

  it("explainWord handles empty response with fallback meaning", async () => {
    const keyStore = createKeyStore("test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "",
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.explainWord("word", "Sentence context.");

    expect(result.meaning).toBe("待复习掌握");
    expect(result.phonetic).toBeUndefined();
  });

  it("explainWords returns empty map if items is empty", async () => {
    const keyStore = createKeyStore("test-key");
    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.explainWords([]);
    expect(result.size).toBe(0);
  });

  it("explainWords sends a single batch prompt and parses responses correctly", async () => {
    const keyStore = createKeyStore("test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content:
                "1. serendipity | [ˌserənˈdɪpɪti] n. 意外发现好事的能力\n" +
                "2. ephemeral | [ɪˈfemərəl] adj. 短暂的\n" +
                "3. take for granted | v. 认为…理所当然\n",
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.explainWords([
      { word: "serendipity", sentence: "It was serendipity." },
      { word: "ephemeral", sentence: "Youth is ephemeral." },
      { word: "take for granted", sentence: "Don't take it for granted." },
    ]);

    expect(result.size).toBe(3);
    expect(result.get("serendipity")?.phonetic).toBe("ˌserənˈdɪpɪti");
    expect(result.get("serendipity")?.meaning).toBe("n. 意外发现好事的能力");
    expect(result.get("ephemeral")?.phonetic).toBe("ɪˈfemərəl");
    expect(result.get("ephemeral")?.meaning).toBe("adj. 短暂的");
    expect(result.get("take for granted")?.phonetic).toBeUndefined();
    expect(result.get("take for granted")?.meaning).toBe("v. 认为…理所当然");

    // 验证确实只发了一次 fetch（只输入一次提示词，更节约 token）
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error("fetch 调用记录不存在");
    const body = JSON.parse(call[1].body as string);
    expect(body.messages[1].content).toContain("1. 目标：serendipity");
    expect(body.messages[1].content).toContain("2. 目标：ephemeral");
    expect(body.messages[1].content).toContain("3. 目标：take for granted");
  });

  it("explainWords handles missing items with fallback meaning", async () => {
    const keyStore = createKeyStore("test-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "word1 | [wɜːd] n. 词",
            },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(keyStore);
    const result = await translator.explainWords([
      { word: "word1", sentence: "Sentence 1" },
      { word: "word2", sentence: "Sentence 2" },
    ]);

    expect(result.size).toBe(2);
    expect(result.get("word1")?.phonetic).toBe("wɜːd");
    expect(result.get("word2")?.meaning).toBe("待复习掌握");
  });

  it("explainWords throws error when api key missing", async () => {
    const keyStore = createKeyStore(null);
    const translator = new DeepSeekTranslator(keyStore);
    await expect(
      translator.explainWords([{ word: "test", sentence: "context" }]),
    ).rejects.toThrowError("未配置 AI API 密钥，请先在“设置”页面填写。");
  });
});

describe("DeepSeekTranslator.correctTranscript", () => {
  function mockCompletion(content: string) {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("只发送段落文字，要求 JSON 输出并解析校对结果", async () => {
    const fetchMock = mockCompletion(
      '```json\n{"paragraphs":["A large corpus.","Second."]}\n```',
    );
    const translator = new DeepSeekTranslator(createKeyStore("test-key"));

    const result = await translator.correctTranscript([
      "A large core pus.",
      "Second.",
    ]);

    expect(result).toEqual(["A large corpus.", "Second."]);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    const body = JSON.parse(String(init.body)) as {
      response_format: unknown;
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0]?.content).toContain("只修正明显的识别错误");
    expect(JSON.parse(body.messages[1]?.content ?? "")).toEqual({
      paragraphs: ["A large core pus.", "Second."],
    });
  });

  it("空输入不发起请求，缺少密钥时报错", async () => {
    const fetchMock = mockCompletion("{}");
    const translator = new DeepSeekTranslator(createKeyStore(null));

    await expect(translator.correctTranscript([])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(translator.correctTranscript(["x"])).rejects.toThrowError(
      "未配置 AI API 密钥",
    );
  });

  it.each([
    ["not json", "不是有效的 JSON"],
    ['{"paragraphs":[1,2]}', "缺少段落列表"],
    ['{"text":"x"}', "缺少段落列表"],
  ])("拒绝格式错误的校对结果：%s", async (content, message) => {
    mockCompletion(content);
    const translator = new DeepSeekTranslator(createKeyStore("test-key"));

    await expect(translator.correctTranscript(["x"])).rejects.toThrowError(message);
  });

  it("HTTP 错误时给出状态说明", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }),
    );
    const translator = new DeepSeekTranslator(createKeyStore("test-key"));

    await expect(translator.correctTranscript(["x"])).rejects.toThrowError(
      "密钥无效或无权限",
    );
  });

  it("支持切换到 OpenCode Go：自动走新路径、自动附带稳定会话头并去除 opencode-go/ 模型前缀", async () => {
    const fetchMock = mockCompletion("测试译文");
    const translator = new DeepSeekTranslator(createKeyStore("oc-key"), {
      getConfig: () => ({
        providerId: "opencode-go",
        baseUrl: "https://opencode.ai/zen/go/v1",
        model: "opencode-go/glm-5.3-flash",
        extraHeaders: {},
      }),
      saveConfig: (c) => c,
      resetConfig: () => ({
        providerId: "deepseek",
        baseUrl: "https://api.deepseek.com",
        model: "deepseek-v4-flash",
        extraHeaders: {},
      }),
    });

    const result = await translator.translate("a", "b", "c");
    expect(result).toBe("测试译文");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/__proxy/opencode/inference/go/openai/v1/chat/completions");
    const sentHeaders = init.headers as Record<string, string>;
    expect(sentHeaders["Content-Type"]).toBe("application/json");
    expect(sentHeaders.Authorization).toBe("Bearer oc-key");
    expect(sentHeaders["x-opencode-session"]).toMatch(/^ses_[A-Za-z0-9_-]{8,64}$/u);
    expect(JSON.parse(String(init.body)).model).toBe("glm-5.3-flash");
  });

  it("403 权限或区域限制时保留上游具体错误说明", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({
          error: { message: "Region restricted: enable Global in Privacy settings" },
        }),
      }),
    );

    const translator = new DeepSeekTranslator(createKeyStore("oc-key"));
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "Region restricted: enable Global in Privacy settings",
    );
  });

  it("第三方模型不支持 response_format 时自动降级重试一次", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: "response_format unsupported" } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '{"paragraphs":["Fixed text."]}' } }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const translator = new DeepSeekTranslator(createKeyStore("test-key"));
    const result = await translator.correctTranscript(["Fixd text."]);
    expect(result).toEqual(["Fixed text."]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)).response_format).toBeUndefined();
  });

  it("testConnection 不截断推理模型 max_tokens 并返回当前服务商、模型与回复内容", async () => {
    const fetchMock = mockCompletion("OK");
    const translator = new DeepSeekTranslator(createKeyStore("test-key"));
    await expect(translator.testConnection()).resolves.toEqual({
      providerName: "DeepSeek（默认）",
      model: "deepseek-v4-flash",
      reply: "OK",
    });
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.max_tokens).toBeUndefined();
  });
});
