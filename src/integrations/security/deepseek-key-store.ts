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

let webSessionKey: string | null = null;

export class DeepSeekKeyStore implements ApiKeyStore {
  async clearKey(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await nativeDeepSeekKey.clearKey();
      return;
    }

    webSessionKey = null;
  }

  async getKey(): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const result = await nativeDeepSeekKey.getKey();
      return result.value?.trim() || null;
    }

    return webSessionKey;
  }

  async hasKey(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await nativeDeepSeekKey.hasKey();
      return result.value;
    }

    return Boolean(webSessionKey);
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

    webSessionKey = normalized;
  }
}

export const deepSeekKeyStore = new DeepSeekKeyStore();
