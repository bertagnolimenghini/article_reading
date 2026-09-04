import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const keyStoreMocks = vi.hoisted(() => ({
  clearKey: vi.fn(),
  hasKey: vi.fn(),
  setKey: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    apiKeyStore: keyStoreMocks,
  }),
}));

import { SettingsPage } from "../../src/entrypoints/web/pages/settings-page";

describe("AI 翻译设置页面", () => {
  beforeEach(() => {
    keyStoreMocks.clearKey.mockReset();
    keyStoreMocks.hasKey.mockReset();
    keyStoreMocks.setKey.mockReset();
    keyStoreMocks.hasKey.mockResolvedValue(false);
  });

  it("saves a key without displaying it again", async () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "未配置" })).toBeInTheDocument();
    const input = screen.getByLabelText("DeepSeek API 密钥");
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

  it("deletes a configured key after confirmation", async () => {
    keyStoreMocks.hasKey.mockResolvedValue(true);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "已配置" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "删除密钥" }));

    await waitFor(() => {
      expect(keyStoreMocks.clearKey).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole("status")).toHaveTextContent("已删除");
    expect(screen.getByRole("heading", { name: "未配置" })).toBeInTheDocument();
  });
});
