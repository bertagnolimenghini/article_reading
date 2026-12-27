import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { LocalAiConfigStore } from "../../src/integrations/security/ai-config-store";

const keyStoreMocks = vi.hoisted(() => ({
  clearKey: vi.fn(),
  hasKey: vi.fn(),
  setKey: vi.fn(),
}));

const translatorMocks = vi.hoisted(() => ({
  testConnection: vi.fn(),
}));

const platformMocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: platformMocks.isNativePlatform,
  },
}));

const aiConfigStore = new LocalAiConfigStore();

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    apiKeyStore: keyStoreMocks,
    aiConfigStore,
    translator: translatorMocks,
  }),
}));

import { SettingsPage } from "../../src/entrypoints/web/pages/settings-page";

describe("AI 翻译与多服务商设置页面", () => {
  beforeEach(() => {
    localStorage.clear();
    keyStoreMocks.clearKey.mockReset();
    keyStoreMocks.hasKey.mockReset();
    keyStoreMocks.setKey.mockReset();
    keyStoreMocks.hasKey.mockResolvedValue(false);
    translatorMocks.testConnection.mockReset();
    platformMocks.isNativePlatform.mockReturnValue(true);
  });

  it("saves an Android key without displaying it again", async () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "未配置" }),
    ).toBeInTheDocument();
    const input = screen.getByLabelText("API 密钥");
    fireEvent.change(input, { target: { value: "secret-value" } });
    fireEvent.click(screen.getByRole("button", { name: "保存密钥" }));

    await waitFor(() => {
      expect(keyStoreMocks.setKey).toHaveBeenCalledWith("secret-value");
    });
    expect(await screen.findByRole("status")).toHaveTextContent("已安全保存");
    expect(screen.getByRole("heading", { name: "已配置" })).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.queryByDisplayValue("secret-value")).not.toBeInTheDocument();
  });

  it("allows local browser configuration and switching to OpenCode Go with custom headers", async () => {
    platformMocks.isNativePlatform.mockReturnValue(false);
    keyStoreMocks.hasKey.mockResolvedValue(true);
    translatorMocks.testConnection.mockResolvedValue({
      providerName: "OpenCode Go 套餐",
      model: "deepseek-v4.1-flash",
      reply: "OK",
    });

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "已配置" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("接口地址（Base URL）")).toHaveValue(
      "https://api.deepseek.com",
    );

    fireEvent.change(screen.getByLabelText("AI 服务商预设"), {
      target: { value: "opencode-go" },
    });
    expect(screen.getByLabelText("接口地址（Base URL）")).toHaveValue(
      "https://opencode.ai/zen/go/v1",
    );
    expect(screen.getByLabelText("模型名称（Model ID）")).toHaveValue(
      "deepseek-v4.1-flash",
    );

    fireEvent.change(screen.getByLabelText(/自定义请求头/u), {
      target: { value: "x-opencode-session: session-test-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存接口配置" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "OpenCode Go 套餐",
    );
    expect(aiConfigStore.getConfig()).toEqual({
      providerId: "opencode-go",
      baseUrl: "https://opencode.ai/zen/go/v1",
      model: "deepseek-v4.1-flash",
      extraHeaders: { "x-opencode-session": "session-test-1" },
    });

    fireEvent.click(screen.getByRole("button", { name: "测试连接" }));
    expect(await screen.findByRole("status")).toHaveTextContent("连接成功");

    fireEvent.click(screen.getByRole("button", { name: "恢复默认 DeepSeek" }));
    expect(screen.getByLabelText("接口地址（Base URL）")).toHaveValue(
      "https://api.deepseek.com",
    );
  });

  it("deletes a configured key after confirmation", async () => {
    keyStoreMocks.hasKey
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "已配置" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "删除密钥" }));

    await waitFor(() => {
      expect(keyStoreMocks.clearKey).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole("status")).toHaveTextContent("已删除");
    expect(screen.getByRole("heading", { name: "未配置" })).toBeInTheDocument();
  });
});
