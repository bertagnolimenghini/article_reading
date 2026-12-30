import type {
  AiConfigStore,
  AiProviderConfig,
  AiProviderId,
  AiProviderPreset,
} from "../../shared/ports/ai-config-store";

export const AI_CONFIG_STORAGE_KEY = "article_reading_ai_provider_config";
export const OPENCODE_SESSION_STORAGE_KEY = "article_reading_opencode_session_id";

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: "deepseek",
    name: "DeepSeek（默认）",
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-v4-flash",
    suggestedModels: ["deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"],
    note: "默认推荐，填写官方密钥即可使用。",
  },
  {
    id: "opencode-go",
    name: "OpenCode Go 套餐",
    baseUrl: "https://opencode.ai/inference/go/openai/v1",
    defaultModel: "glm-5.3-flash",
    suggestedModels: [
      "glm-5.3-flash",
      "deepseek-v4.1-flash",
      "kimi-k3.2-flash",
      "minimax-m3.1-flash",
      "glm-5.3",
      "deepseek-v4-pro",
      "kimi-k3",
    ],
    note: "自动附带会话标识；若用 DeepSeek 模型报错，请在 OpenCode Console › Privacy 开启 Global 区域。",
  },
  {
    id: "opencode-zen",
    name: "OpenCode Zen",
    baseUrl: "https://opencode.ai/inference/openai/v1",
    defaultModel: "glm-5.3-flash",
    suggestedModels: ["glm-5.3-flash", "deepseek-v4.1-flash", "glm-5.3", "kimi-k3"],
    note: "OpenCode 按量计费接口。",
  },
  {
    id: "siliconflow",
    name: "硅基流动 SiliconFlow",
    baseUrl: "https://api.siliconflow.cn/v1",
    defaultModel: "deepseek-ai/DeepSeek-V3",
    suggestedModels: ["deepseek-ai/DeepSeek-V3", "Qwen/Qwen2.5-72B-Instruct"],
  },
  {
    id: "dashscope",
    name: "通义千问 DashScope",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen-plus",
    suggestedModels: ["qwen-plus", "qwen-turbo", "qwen-max"],
  },
  {
    id: "bigmodel",
    name: "智谱 BigModel",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    defaultModel: "glm-4-flash",
    suggestedModels: ["glm-4-flash", "glm-4-plus"],
  },
  {
    id: "moonshot",
    name: "Moonshot / Kimi",
    baseUrl: "https://api.moonshot.cn/v1",
    defaultModel: "moonshot-v1-8k",
    suggestedModels: ["moonshot-v1-8k", "kimi-k2-0905-preview"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "deepseek/deepseek-chat",
    suggestedModels: ["deepseek/deepseek-chat", "openai/gpt-4o-mini"],
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4.1-mini"],
  },
  {
    id: "custom",
    name: "自定义 OpenAI 兼容接口",
    baseUrl: "",
    defaultModel: "",
    suggestedModels: [],
    note: "支持任意 OpenAI Chat Completions 兼容接口（需 https://，本机调试允许 http://127.0.0.1 或 http://localhost）。",
    suggestExtraHeaders: true,
  },
] as const;

const PRESET_MAP = new Map<AiProviderId, AiProviderPreset>(
  AI_PROVIDER_PRESETS.map((preset) => [preset.id, preset]),
);

const FORBIDDEN_HEADERS = new Set([
  "authorization",
  "content-type",
  "cookie",
  "host",
  "origin",
  "referer",
]);
const HEADER_NAME_PATTERN = /^[A-Za-z0-9-]+$/u;
const CONTROL_CHARS = /[\r\n\u0000-\u001f\u007f]/u;

export function getAiProviderPreset(providerId: AiProviderId): AiProviderPreset {
  return PRESET_MAP.get(providerId) ?? AI_PROVIDER_PRESETS[0]!;
}

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  providerId: "deepseek",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-v4-flash",
  extraHeaders: {},
};

const OPENCODE_LEGACY_PATH_MAP: Readonly<Record<string, string>> = {
  "/zen/go": "/inference/go/openai/v1",
  "/zen/go/v1": "/inference/go/openai/v1",
  "/zen/go/v1/chat/completions": "/inference/go/openai/v1/chat/completions",
  "/inference/go": "/inference/go/openai/v1",
  "/inference/go/v1": "/inference/go/openai/v1",
  "/zen": "/inference/openai/v1",
  "/zen/v1": "/inference/openai/v1",
  "/zen/v1/chat/completions": "/inference/openai/v1/chat/completions",
  "/inference": "/inference/openai/v1",
  "/inference/v1": "/inference/openai/v1",
};

let fallbackOpenCodeSessionId: string | null = null;

/**
 * 为 OpenCode 推理网关生成并持久化本机稳定的会话标识（`ses_...`），
 * 避免因缺少 `x-opencode-session` 请求头返回 400 MissingSessionID。
 */
export function getOrCreateOpenCodeSessionId(): string {
  try {
    const existing = globalThis.localStorage?.getItem(OPENCODE_SESSION_STORAGE_KEY)?.trim();
    if (existing && /^ses_[A-Za-z0-9_-]{8,64}$/u.test(existing)) {
      return existing;
    }
  } catch {
    // 忽略存储读取失败
  }

  if (fallbackOpenCodeSessionId) {
    return fallbackOpenCodeSessionId;
  }

  const rawId =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/gu, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const sessionId = `ses_${rawId}`;
  fallbackOpenCodeSessionId = sessionId;

  try {
    globalThis.localStorage?.setItem(OPENCODE_SESSION_STORAGE_KEY, sessionId);
  } catch {
    // 忽略存储写入失败
  }

  return sessionId;
}

/**
 * 校验并规整 AI API Base URL：
 * - 远端服务必须使用 https://；
 * - 仅允许本机回环地址（localhost / 127.0.0.1）使用 http://（例如本地 Ollama / 代理）；
 * - 自动将 OpenCode 旧版或简写路径规范为官方 OpenAI 兼容入口。
 */
export function normalizeAiBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/u, "");
  if (!trimmed) {
    throw new Error("请填写 AI 接口地址（Base URL）。");
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("AI 接口地址格式不正确，请输入完整的 https:// 网址。");
  }

  const host = url.hostname.toLowerCase();
  const isLocalhost = host === "127.0.0.1" || host === "localhost";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalhost)) {
    throw new Error(
      "AI 接口地址必须使用 https://（仅本机 localhost / 127.0.0.1 允许 http://）。",
    );
  }

  if (host === "opencode.ai") {
    const cleanPath = url.pathname.replace(/\/+$/u, "").toLowerCase();
    const mappedPath = OPENCODE_LEGACY_PATH_MAP[cleanPath];
    if (mappedPath) {
      url.pathname = mappedPath;
    }
  }

  return url.toString().replace(/\/+$/u, "");
}

/**
 * 将 Base URL 规整为 OpenAI Chat Completions 完整请求路径，
 * 避免重复拼接 `/chat/completions`。
 */
export function resolveChatCompletionsUrl(baseUrl: string): string {
  const normalized = normalizeAiBaseUrl(baseUrl);
  if (/\/chat\/completions$/iu.test(normalized)) {
    return normalized;
  }
  return `${normalized}/chat/completions`;
}

export function sanitizeExtraHeaders(
  headers: Record<string, string> | undefined,
): Record<string, string> {
  if (!headers) {
    return {};
  }

  const cleaned: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(headers)) {
    const key = rawKey.trim();
    const value = rawValue.trim();
    if (!key || !value) {
      continue;
    }
    if (
      !HEADER_NAME_PATTERN.test(key) ||
      FORBIDDEN_HEADERS.has(key.toLowerCase()) ||
      CONTROL_CHARS.test(value)
    ) {
      continue;
    }
    cleaned[key] = value.slice(0, 256);
  }
  return cleaned;
}

/**
 * 解析“每行 `Header-Name: value`”格式的自定义请求头文本。
 */
export function parseExtraHeadersText(input: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = input.split(/\r?\n/u);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const separator = line.indexOf(":");
    if (separator <= 0) {
      throw new Error(`自定义请求头格式不正确（应为 名称: 值）：${line}`);
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!HEADER_NAME_PATTERN.test(key)) {
      throw new Error(`自定义请求头名称不合法：${key}`);
    }
    if (FORBIDDEN_HEADERS.has(key.toLowerCase())) {
      throw new Error(`不允许覆盖系统保留请求头：${key}`);
    }
    if (!value || CONTROL_CHARS.test(value)) {
      throw new Error(`自定义请求头值不合法：${key}`);
    }
    result[key] = value.slice(0, 256);
  }
  return result;
}

export function formatExtraHeadersText(headers: Record<string, string>): string {
  return Object.entries(headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
}

function normalizeConfig(input: Partial<AiProviderConfig>): AiProviderConfig {
  const providerId: AiProviderId =
    input.providerId && PRESET_MAP.has(input.providerId)
      ? input.providerId
      : "deepseek";
  const baseUrl = normalizeAiBaseUrl(input.baseUrl ?? "");
  const model = (input.model ?? "").trim().slice(0, 120);
  if (!model) {
    throw new Error("请填写模型名称（Model ID）。");
  }

  return {
    providerId,
    baseUrl,
    model,
    extraHeaders: sanitizeExtraHeaders(input.extraHeaders),
  };
}

export class LocalAiConfigStore implements AiConfigStore {
  getConfig(): AiProviderConfig {
    try {
      const saved = globalThis.localStorage?.getItem(AI_CONFIG_STORAGE_KEY);
      if (!saved) {
        return { ...DEFAULT_AI_CONFIG, extraHeaders: {} };
      }
      const parsed = JSON.parse(saved) as Partial<AiProviderConfig>;
      return normalizeConfig(parsed);
    } catch {
      return { ...DEFAULT_AI_CONFIG, extraHeaders: {} };
    }
  }

  saveConfig(config: AiProviderConfig): AiProviderConfig {
    const normalized = normalizeConfig(config);
    try {
      globalThis.localStorage?.setItem(
        AI_CONFIG_STORAGE_KEY,
        JSON.stringify(normalized),
      );
    } catch {
      throw new Error("无法保存 AI 配置到浏览器本地存储，请检查浏览器隐私设置。");
    }
    return normalized;
  }

  resetConfig(): AiProviderConfig {
    try {
      globalThis.localStorage?.removeItem(AI_CONFIG_STORAGE_KEY);
    } catch {
      // 忽略存储清除异常
    }
    return { ...DEFAULT_AI_CONFIG, extraHeaders: {} };
  }
}

export const aiConfigStore = new LocalAiConfigStore();
