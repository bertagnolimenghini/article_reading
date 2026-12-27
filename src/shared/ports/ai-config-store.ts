export type AiProviderId =
  | "deepseek"
  | "opencode-go"
  | "opencode-zen"
  | "siliconflow"
  | "dashscope"
  | "bigmodel"
  | "moonshot"
  | "openrouter"
  | "openai"
  | "custom";

export interface AiProviderPreset {
  id: AiProviderId;
  name: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: readonly string[];
  /** 服务商使用提示（如所需请求头或兼容说明）。 */
  note?: string;
  /** 是否建议展开自定义请求头（例如 OpenCode Go 要求 x-opencode-session）。 */
  suggestExtraHeaders?: boolean;
}

export interface AiProviderConfig {
  providerId: AiProviderId;
  baseUrl: string;
  model: string;
  /** 可选自定义请求头（例如 x-opencode-session），仅保存在本机。 */
  extraHeaders: Record<string, string>;
}

/**
 * 保存非密钥类 AI 服务商配置（接口地址、模型名称与可选自定义请求头）。
 * API 密钥单独由 ApiKeyStore 保管（PC 浏览器 localStorage / Android Keystore）。
 */
export interface AiConfigStore {
  getConfig(): AiProviderConfig;
  saveConfig(config: AiProviderConfig): AiProviderConfig;
  resetConfig(): AiProviderConfig;
}
