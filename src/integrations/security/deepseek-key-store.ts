import { Capacitor, registerPlugin } from "@capacitor/core";

import type { ApiKeyStore } from "../../shared/ports/api-key-store";

interface BooleanResult {
  value: boolean;
}

interface KeyResult {
  value?: string;
}

interface NativeDeepSeekKeyPlugin {
  clearKey(): Promise<void>;
  getKey(): Promise<KeyResult>;
  hasKey(): Promise<BooleanResult>;
  setKey(options: { value: string }): Promise<void>;
}

const nativeDeepSeekKey = registerPlugin<NativeDeepSeekKeyPlugin>("DeepSeekKey");

/**
 * 电脑端浏览器本地存储键名：仅保存在当前浏览器 localStorage，
 * 不写入项目目录、构建产物、JSON 备份或 GitHub 同步文件。
 */
export const DESKTOP_DEEPSEEK_KEY_STORAGE_KEY =
  "article_reading_deepseek_api_key";

function getDevEnvApiKey(): string | null {
  if (typeof __ARTICLE_READING_DESKTOP_DEEPSEEK_API_KEY__ === "undefined") {
    return null;
  }

  return __ARTICLE_READING_DESKTOP_DEEPSEEK_API_KEY__.trim() || null;
}

function readBrowserLocalKey(): string | null {
  try {
    return globalThis.localStorage?.getItem(DESKTOP_DEEPSEEK_KEY_STORAGE_KEY)?.trim() || null;
  } catch {
    return null;
  }
}

export class DeepSeekKeyStore implements ApiKeyStore {
  async clearKey(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await nativeDeepSeekKey.clearKey();
      return;
    }

    try {
      globalThis.localStorage?.removeItem(DESKTOP_DEEPSEEK_KEY_STORAGE_KEY);
    } catch {
      // 忽略浏览器存储访问异常
    }
  }

  async getKey(): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const result = await nativeDeepSeekKey.getKey();
      return result.value?.trim() || null;
    }

    return readBrowserLocalKey() || getDevEnvApiKey();
  }

  async hasKey(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await nativeDeepSeekKey.hasKey();
      return result.value;
    }

    return Boolean(readBrowserLocalKey() || getDevEnvApiKey());
  }

  async setKey(value: string): Promise<void> {
    const normalized = value.trim();
    if (!normalized) {
      throw new Error("API 密钥不能为空。");
    }

    if (Capacitor.isNativePlatform()) {
      await nativeDeepSeekKey.setKey({ value: normalized });
      return;
    }

    try {
      globalThis.localStorage.setItem(
        DESKTOP_DEEPSEEK_KEY_STORAGE_KEY,
        normalized,
      );
    } catch {
      throw new Error("无法保存密钥到浏览器本地存储，请检查浏览器隐私设置。");
    }
  }
}

export const deepSeekKeyStore = new DeepSeekKeyStore();
