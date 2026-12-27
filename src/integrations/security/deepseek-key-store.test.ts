import { beforeEach, describe, expect, it, vi } from "vitest";

const nativeMocks = vi.hoisted(() => ({
  clearKey: vi.fn(),
  getKey: vi.fn(),
  hasKey: vi.fn(),
  isNativePlatform: vi.fn(),
  setKey: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: nativeMocks.isNativePlatform,
  },
  registerPlugin: () => ({
    clearKey: nativeMocks.clearKey,
    getKey: nativeMocks.getKey,
    hasKey: nativeMocks.hasKey,
    setKey: nativeMocks.setKey,
  }),
}));

import {
  DeepSeekKeyStore,
  DESKTOP_DEEPSEEK_KEY_STORAGE_KEY,
} from "./deepseek-key-store";

describe("DeepSeekKeyStore", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    nativeMocks.clearKey.mockReset();
    nativeMocks.getKey.mockReset();
    nativeMocks.hasKey.mockReset();
    nativeMocks.setKey.mockReset();
    nativeMocks.isNativePlatform.mockReturnValue(false);
  });

  it("saves, reads, and clears the desktop key in browser localStorage", async () => {
    const store = new DeepSeekKeyStore();

    expect(await store.hasKey()).toBe(false);
    await store.setKey("  desktop-local-key  ");

    expect(localStorage.getItem(DESKTOP_DEEPSEEK_KEY_STORAGE_KEY)).toBe(
      "desktop-local-key",
    );
    expect(await store.getKey()).toBe("desktop-local-key");
    expect(await store.hasKey()).toBe(true);

    await store.clearKey();
    expect(await store.getKey()).toBeNull();
    expect(await store.hasKey()).toBe(false);
  });

  it("falls back to dev-mode env key on desktop when localStorage is empty, and prefers localStorage", async () => {
    vi.stubGlobal(
      "__ARTICLE_READING_DESKTOP_DEEPSEEK_API_KEY__",
      "  dev-env-key  ",
    );
    const store = new DeepSeekKeyStore();

    expect(await store.getKey()).toBe("dev-env-key");
    expect(await store.hasKey()).toBe(true);

    await store.setKey("browser-local-key");
    expect(await store.getKey()).toBe("browser-local-key");

    await store.clearKey();
    expect(await store.getKey()).toBe("dev-env-key");
  });

  it("delegates Android storage to the native Keystore plugin", async () => {
    nativeMocks.isNativePlatform.mockReturnValue(true);
    nativeMocks.getKey.mockResolvedValue({ value: "native-key" });
    nativeMocks.hasKey.mockResolvedValue({ value: true });
    const store = new DeepSeekKeyStore();

    await store.setKey("  native-key  ");

    expect(nativeMocks.setKey).toHaveBeenCalledWith({ value: "native-key" });
    expect(localStorage.getItem(DESKTOP_DEEPSEEK_KEY_STORAGE_KEY)).toBeNull();
    expect(await store.getKey()).toBe("native-key");
    expect(await store.hasKey()).toBe(true);
    await store.clearKey();
    expect(nativeMocks.clearKey).toHaveBeenCalledTimes(1);
  });

  it("rejects an empty key", async () => {
    const store = new DeepSeekKeyStore();

    await expect(store.setKey("   ")).rejects.toThrow("API 密钥不能为空。");
  });
});
