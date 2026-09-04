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

import { DeepSeekKeyStore } from "./deepseek-key-store";

describe("DeepSeekKeyStore", () => {
  beforeEach(() => {
    nativeMocks.clearKey.mockReset();
    nativeMocks.getKey.mockReset();
    nativeMocks.hasKey.mockReset();
    nativeMocks.setKey.mockReset();
    nativeMocks.isNativePlatform.mockReturnValue(false);
  });

  it("keeps the key in memory only in web development mode", async () => {
    const store = new DeepSeekKeyStore();
    await store.clearKey();

    await store.setKey("  session-key  ");

    expect(await store.getKey()).toBe("session-key");
    expect(await store.hasKey()).toBe(true);
    await store.clearKey();
    expect(await store.getKey()).toBeNull();
  });

  it("delegates Android storage to the native Keystore plugin", async () => {
    nativeMocks.isNativePlatform.mockReturnValue(true);
    nativeMocks.getKey.mockResolvedValue({ value: "native-key" });
    nativeMocks.hasKey.mockResolvedValue({ value: true });
    const store = new DeepSeekKeyStore();

    await store.setKey("  native-key  ");

    expect(nativeMocks.setKey).toHaveBeenCalledWith({ value: "native-key" });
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
