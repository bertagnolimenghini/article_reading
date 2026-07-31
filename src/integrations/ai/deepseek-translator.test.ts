import { describe, it, expect, vi, beforeEach } from "vitest";
import { DeepSeekTranslator } from "./deepseek-translator";

describe("DeepSeekTranslator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("throws error when api key is not configured", async () => {
    vi.stubEnv("VITE_DEEPSEEK_API_KEY", "");
    const translator = new DeepSeekTranslator();
    await expect(translator.translate("prefix", "selected", "suffix")).rejects.toThrowError(
      "未配置 DeepSeek API 密钥，请配置环境变量 VITE_DEEPSEEK_API_KEY（如系统环境变量或 .env.local 中）。",
    );
  });

  it("sends correct payload and returns content on success", async () => {
    vi.stubEnv("VITE_DEEPSEEK_API_KEY", "test-key");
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

    const translator = new DeepSeekTranslator();
    const result = await translator.translate("前", "中", "后");

    expect(result).toBe("翻译结果");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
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

  it("handles 401 unauthorized", async () => {
    vi.stubEnv("VITE_DEEPSEEK_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      }),
    );

    const translator = new DeepSeekTranslator();
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "DeepSeek API 密钥无效或无权限，请检查配置。",
    );
  });

  it("handles network error", async () => {
    vi.stubEnv("VITE_DEEPSEEK_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network Error")),
    );

    const translator = new DeepSeekTranslator();
    await expect(translator.translate("a", "b", "c")).rejects.toThrowError(
      "连接 DeepSeek API 失败，请检查网络设置。",
    );
  });
});
