import type { Translator } from "../../shared/ports/translator";
import type { ApiKeyStore } from "../../shared/ports/api-key-store";

interface DeepSeekResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export class DeepSeekTranslator implements Translator {
  constructor(private readonly apiKeyStore: ApiKeyStore) {}

  async translate(
    prefixText: string,
    selectedText: string,
    suffixText: string,
  ): Promise<string> {
    const apiKey = await this.apiKeyStore.getKey();
    if (!apiKey) {
      throw new Error("未配置 DeepSeek API 密钥，请先在“设置”页面填写。");
    }

    const systemPrompt = "结合上下文，将【划线内容】翻译为地道中文。仅输出最终译文，严禁输出任何解释或多余字符。";
    const userPrompt = `前文：${prefixText} 【划线内容】：${selectedText} 后文：${suffixText}`;

    let response: Response;
    try {
      response = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-v4-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
    } catch (caught) {
      throw new Error("连接 DeepSeek API 失败，请检查网络设置。");
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error("DeepSeek API 密钥无效或无权限，请检查配置。");
      }
      throw new Error(`请求 DeepSeek API 失败（状态码 ${response.status}）。`);
    }

    let data: DeepSeekResponse;
    try {
      data = (await response.json()) as DeepSeekResponse;
    } catch {
      throw new Error("解析 DeepSeek API 响应失败。");
    }

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("DeepSeek API 返回了空的结果。");
    }

    return content.trim();
  }
}
