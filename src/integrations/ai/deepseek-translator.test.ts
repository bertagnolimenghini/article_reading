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
      "未配置 DeepSeek API 密钥，请先在“设置”页面填写。",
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
      content: "结合上下文，将【划线内容】翻译为地道中文。仅输出最终译文，严禁输出任何解释或多余字符。",
    });
    expect(body.messages[1]).toEqual({
      role: "user",
      content: "前文：前 【划线内容】：中 后文：后",
    });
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
      "DeepSeek API 密钥无效或无权限，请检查配置。",
    );
  });

  it("handles network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network Error")),
    );

    const translator = new DeepSeekTranslator(createKeyStore("test-key"));
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "连接 DeepSeek API 失败，请检查网络设置。",
    );
  });
});
