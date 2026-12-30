import { Capacitor, CapacitorHttp } from "@capacitor/core";

import type { AiConfigStore } from "../../shared/ports/ai-config-store";
import type { ApiKeyStore } from "../../shared/ports/api-key-store";
import type { TranscriptCorrector } from "../../shared/ports/transcript-corrector";
import type {
  AiConnectionTestResult,
  Translator,
  WordExplanation,
} from "../../shared/ports/translator";
import {
  aiConfigStore as defaultAiConfigStore,
  getAiProviderPreset,
  getOrCreateOpenCodeSessionId,
  resolveChatCompletionsUrl,
} from "../security/ai-config-store";

const TRANSCRIPT_CORRECTION_PROMPT =
  "你是中英文视频文稿校对员。输入是 JSON：{\"paragraphs\": [...]}，每项是一段语音识别或字幕文稿。" +
  "只修正明显的识别错误：同音或近音误识别的单词或汉字、拼写错误、错误断词或合词、口吃重复与 um/uh 等填充词、自动字幕缺失的基本标点与句首大小写。" +
  "严禁改写句式、增删观点、意译、翻译、总结，严禁合并或拆分段落；无法确定的专有名词保持原样。" +
  "只输出 JSON：{\"paragraphs\": [...]}，段落数量和顺序必须与输入完全一致。";

/** PC 浏览器开发/预览环境下对无 CORS 头的固定白名单 AI 网关转发（与 vite.config.ts 一致）。 */
const WEB_AI_PROXY_HOSTS: Readonly<Record<string, string>> = {
  "opencode.ai": "/__proxy/opencode",
};

interface ChatCompletionMessage {
  role: "system" | "user";
  content: string;
}

interface OpenAiCompatibleResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

function parseCorrectedParagraphs(content: string): string[] {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/iu, "")
    .replace(/\s*```$/u, "");

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    // 部分模型会在 JSON 前后附带简短说明，尝试提取最外层 JSON 对象
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        data = JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        throw new Error("AI 返回的校对结果不是有效的 JSON。");
      }
    } else {
      throw new Error("AI 返回的校对结果不是有效的 JSON。");
    }
  }

  const paragraphs =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as { paragraphs?: unknown }).paragraphs
      : data;

  if (
    !Array.isArray(paragraphs) ||
    !paragraphs.every((paragraph) => typeof paragraph === "string")
  ) {
    throw new Error("AI 返回的校对结果缺少段落列表。");
  }

  return paragraphs as string[];
}

function isOpenCodeHost(targetUrl: string): boolean {
  try {
    return new URL(targetUrl).hostname.toLowerCase() === "opencode.ai";
  } catch {
    return false;
  }
}

function hasHeaderCaseInsensitive(
  headers: Record<string, string>,
  headerName: string,
): boolean {
  const lower = headerName.toLowerCase();
  return Object.keys(headers).some((key) => key.toLowerCase() === lower);
}

function normalizeModelForProvider(model: string, openCodeTarget: boolean): string {
  const trimmed = model.trim();
  if (openCodeTarget) {
    return trimmed.replace(/^opencode(?:-go)?\//iu, "");
  }
  return trimmed;
}

function resolveRequestUrlForWeb(targetUrl: string): string {
  try {
    const parsed = new URL(targetUrl);
    const prefix = WEB_AI_PROXY_HOSTS[parsed.hostname.toLowerCase()];
    if (prefix) {
      return `${prefix}${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // 交由上游校验
  }
  return targetUrl;
}

function extractUpstreamErrorDetail(data: unknown): string | null {
  if (typeof data === "string") {
    try {
      return extractUpstreamErrorDetail(JSON.parse(data));
    } catch {
      return null;
    }
  }
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const errorObj = (data as { error?: unknown }).error;
  if (typeof errorObj === "string" && errorObj.trim()) {
    return errorObj.trim().slice(0, 200);
  }
  if (
    typeof errorObj === "object" &&
    errorObj !== null &&
    typeof (errorObj as { message?: unknown }).message === "string"
  ) {
    return (errorObj as { message: string }).message.trim().slice(0, 200);
  }
  return null;
}

/**
 * OpenAI Chat Completions 兼容客户端。
 *
 * 默认接入 DeepSeek，同时支持用户在“设置”页面自由切换为 OpenCode Go、
 * OpenCode Zen、硅基流动、通义千问、智谱、OpenRouter、OpenAI 或自定义网关。
 */
export class DeepSeekTranslator implements Translator, TranscriptCorrector {
  constructor(
    private readonly apiKeyStore: ApiKeyStore,
    private readonly configStore: AiConfigStore = defaultAiConfigStore,
  ) {}

  private async postChatCompletion(
    messages: ChatCompletionMessage[],
    options: { jsonObject?: boolean; maxTokens?: number } = {},
  ): Promise<{ content: string; providerName: string; model: string }> {
    const apiKey = await this.apiKeyStore.getKey();
    if (!apiKey) {
      throw new Error("未配置 AI API 密钥，请先在“设置”页面填写。");
    }

    const config = this.configStore.getConfig();
    const providerName = getAiProviderPreset(config.providerId).name;
    const targetUrl = resolveChatCompletionsUrl(config.baseUrl);
    const openCodeTarget = isOpenCodeHost(targetUrl);
    const resolvedModel = normalizeModelForProvider(config.model, openCodeTarget);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...config.extraHeaders,
    };

    if (openCodeTarget && !hasHeaderCaseInsensitive(headers, "x-opencode-session")) {
      headers["x-opencode-session"] = getOrCreateOpenCodeSessionId();
    }

    const sendRequest = async (useJsonFormat: boolean) => {
      const payload: Record<string, unknown> = {
        model: resolvedModel,
        messages,
      };
      if (useJsonFormat) {
        payload.response_format = { type: "json_object" };
      }
      if (options.maxTokens !== undefined) {
        payload.max_tokens = options.maxTokens;
      }

      if (Capacitor.isNativePlatform()) {
        const nativeHeaders =
          openCodeTarget && !hasHeaderCaseInsensitive(headers, "user-agent")
            ? { ...headers, "User-Agent": "article-reading/1.1" }
            : headers;
        try {
          const nativeResponse = await CapacitorHttp.post({
            url: targetUrl,
            headers: nativeHeaders,
            data: payload,
            responseType: "json",
            connectTimeout: 20_000,
            readTimeout: 60_000,
          });
          return {
            ok: nativeResponse.status >= 200 && nativeResponse.status < 300,
            status: nativeResponse.status,
            data: nativeResponse.data as unknown,
          };
        } catch {
          throw new Error(`连接 ${providerName} API 失败，请检查网络或接口地址。`);
        }
      }

      let response: Response;
      try {
        response = await fetch(resolveRequestUrlForWeb(targetUrl), {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });
      } catch {
        throw new Error(`连接 ${providerName} API 失败，请检查网络设置或接口地址。`);
      }

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      return {
        ok: response.ok,
        status: response.status,
        data,
      };
    };

    let result = await sendRequest(Boolean(options.jsonObject));

    // 部分兼容接口或模型不支持 response_format: json_object，遇 400/422 自动退回纯提示词模式重试一次
    if (
      !result.ok &&
      options.jsonObject &&
      (result.status === 400 || result.status === 422)
    ) {
      const retry = await sendRequest(false);
      if (retry.ok) {
        result = retry;
      }
    }

    if (!result.ok) {
      const detail = extractUpstreamErrorDetail(result.data);
      if (result.status === 401 || result.status === 403) {
        throw new Error(
          detail
            ? `${providerName} API 密钥无效或无权限：${detail}`
            : `${providerName} API 密钥无效或无权限，请检查配置。`,
        );
      }
      throw new Error(
        detail
          ? `请求 ${providerName} API 失败（状态码 ${result.status}）：${detail}`
          : `请求 ${providerName} API 失败（状态码 ${result.status}）。`,
      );
    }

    let responseData = result.data;
    if (typeof responseData === "string") {
      try {
        responseData = JSON.parse(responseData) as unknown;
      } catch {
        responseData = null;
      }
    }

    if (typeof responseData !== "object" || responseData === null) {
      throw new Error(`解析 ${providerName} API 响应失败。`);
    }

    const parsed = responseData as OpenAiCompatibleResponse;
    const content = parsed.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`${providerName} API 返回了空的结果。`);
    }

    return {
      content: content.trim(),
      providerName,
      model: resolvedModel,
    };
  }

  async testConnection(): Promise<AiConnectionTestResult> {
    const { content, providerName, model } = await this.postChatCompletion([
      { role: "user", content: "Reply with OK only." },
    ]);
    return {
      providerName,
      model,
      reply: content,
    };
  }

  /**
   * 校对视频文稿：只发送文稿段落文字，不发送标题、链接或其他本地数据。
   */
  async correctTranscript(paragraphs: string[]): Promise<string[]> {
    if (paragraphs.length === 0) {
      return [];
    }

    const { content } = await this.postChatCompletion(
      [
        { role: "system", content: TRANSCRIPT_CORRECTION_PROMPT },
        { role: "user", content: JSON.stringify({ paragraphs }) },
      ],
      { jsonObject: true },
    );

    return parseCorrectedParagraphs(content);
  }

  async translate(
    prefixText: string,
    selectedText: string,
    suffixText: string,
  ): Promise<string> {
    const cleanTarget = selectedText.trim();
    const cleanPrefix = prefixText.trim().slice(-60);
    const cleanSuffix = suffixText.trim().slice(0, 60);

    const systemPrompt =
      "结合语境翻译【划线】。单词输出：[音标] 词性. 释义；短语输出：词性. 释义（可省略音标）；句子输出译文。严禁废话。";
    const userPrompt = `语境：${cleanPrefix}【${cleanTarget}】${cleanSuffix}`;

    const { content } = await this.postChatCompletion([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ]);

    return content;
  }

  async explainWord(
    word: string,
    sentence: string,
  ): Promise<WordExplanation> {
    const cleanWord = word.trim();
    const cleanSentence = sentence.trim().slice(0, 80);

    const systemPrompt =
      "结合语境给出单词或短语的音标、词性与释义。格式：[音标] 词性. 释义（短语无音标可省略）。严禁废话。";
    const userPrompt = `目标：${cleanWord}\n语境：${cleanSentence}`;

    let content = "";
    try {
      const response = await this.postChatCompletion([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]);
      content = response.content;
    } catch (caught) {
      if (caught instanceof Error && caught.message.includes("返回了空的结果")) {
        return { meaning: "待复习掌握" };
      }
      throw caught;
    }

    const match = content.match(/\[(.*?)\][:\s]*(.*)$/s);
    if (match) {
      const phonetic = match[1]?.trim().replace(/^[/]|[/]$/g, "");
      return {
        phonetic: phonetic || undefined,
        meaning: match[2]?.trim() || content,
      };
    }

    return { meaning: content };
  }

  async explainWords(
    items: Array<{ word: string; sentence: string }>,
  ): Promise<Map<string, WordExplanation>> {
    const resultMap = new Map<string, WordExplanation>();
    if (!items || items.length === 0) {
      return resultMap;
    }

    const systemPrompt =
      "结合语境给出列表中每个英文单词或短语的音标、词性与释义。每行一个，严格保持格式：目标词 | [音标] 词性. 释义\n若为短语或无音标可省略音标，格式为：目标词 | 词性. 释义。严禁输出任何废话或前言后语。";

    const userPrompt = items
      .map((item, index) => {
        const cleanWord = item.word.trim();
        const cleanSentence = item.sentence.trim().slice(0, 80);
        return `${index + 1}. 目标：${cleanWord} | 语境：${cleanSentence}`;
      })
      .join("\n");

    let content = "";
    try {
      const response = await this.postChatCompletion([
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ]);
      content = response.content;
    } catch (caught) {
      if (caught instanceof Error && caught.message.includes("返回了空的结果")) {
        for (const item of items) {
          resultMap.set(item.word.trim().toLowerCase(), {
            meaning: "待复习掌握",
          });
        }
        return resultMap;
      }
      throw caught;
    }

    const lines = content.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const normalizedLine = line.replace(/[\uff5c]/g, "|");
      const strippedLine = normalizedLine.replace(/^\d+[.、\s-]+\s*/, "");

      if (strippedLine.includes("|")) {
        const parts = strippedLine.split("|");
        const wordCandidate = parts[0]?.trim().toLowerCase() ?? "";
        const rest = parts.slice(1).join("|").trim();

        if (wordCandidate && rest) {
          const match = rest.match(/\[(.*?)\][:\s]*(.*)$/s);
          if (match) {
            const phonetic = match[1]?.trim().replace(/^[[/]+|[\]/]+$/g, "");
            resultMap.set(wordCandidate, {
              phonetic: phonetic || undefined,
              meaning: match[2]?.trim() || rest,
            });
          } else {
            resultMap.set(wordCandidate, {
              meaning: rest,
            });
          }
        }
      }
    }

    for (const item of items) {
      const key = item.word.trim().toLowerCase();
      if (!resultMap.has(key)) {
        let found = false;
        for (const line of lines) {
          const cleanLine = line.trim();
          if (cleanLine.toLowerCase().includes(key)) {
            const match = cleanLine.match(/\[(.*?)\][:\s]*(.*)$/s);
            if (match) {
              const phonetic = match[1]?.trim().replace(/^[[/]+|[\]/]+$/g, "");
              resultMap.set(key, {
                phonetic: phonetic || undefined,
                meaning: match[2]?.trim() || cleanLine,
              });
              found = true;
              break;
            }
          }
        }
        if (!found) {
          resultMap.set(key, { meaning: "待复习掌握" });
        }
      }
    }

    return resultMap;
  }
}
