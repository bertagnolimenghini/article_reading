import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const storeMocks = vi.hoisted(() => ({
  exportData: vi.fn(),
  importData: vi.fn(),
  refresh: vi.fn(),
}));

const nativeMocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => false),
  share: vi.fn(),
  writeFile: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: nativeMocks.isNativePlatform,
  },
}));

vi.mock("@capacitor/filesystem", () => ({
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
  Filesystem: { writeFile: nativeMocks.writeFile },
}));

vi.mock("@capacitor/share", () => ({
  Share: { share: nativeMocks.share },
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    store: {
      exportData: storeMocks.exportData,
      importData: storeMocks.importData,
    },
    refresh: storeMocks.refresh,
  }),
}));

import { DataPage } from "../../src/entrypoints/web/pages/data-page";

const backup = {
  formatVersion: 1,
  exportedAt: "2026-07-30T08:00:00.000Z",
  articles: [
    {
      id: "article-1",
      title: "Article",
      sourceUrl: null,
      language: "en",
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Alpha." }],
          },
        ],
      },
      plainText: "Alpha.",
      contentVersion: 1,
      schemaVersion: 1,
      createdAt: "2026-07-30T07:00:00.000Z",
      updatedAt: "2026-07-30T07:00:00.000Z",
    },
  ],
  highlights: [],
  settings: [
    {
      key: "reader",
      value: { fontSize: 18 },
      schemaVersion: 1,
      updatedAt: "2026-07-30T07:20:00.000Z",
    },
  ],
};

describe("数据备份页面", () => {
  beforeEach(() => {
    nativeMocks.isNativePlatform.mockReturnValue(false);
    nativeMocks.share.mockReset();
    nativeMocks.writeFile.mockReset();
    storeMocks.exportData.mockReset();
  });

  it("校验文件后显示文章、高亮和设置数量", async () => {
    const file = new File([JSON.stringify(backup)], "backup.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", {
      value: async () => JSON.stringify(backup),
    });

    render(
      <MemoryRouter>
        <DataPage />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText("选择 JSON 文件");
    fireEvent.change(input, { target: { files: [file] } });

    expect(
      await screen.findByRole("heading", { name: "备份已通过校验" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 篇")).toBeInTheDocument();
    expect(screen.getByText("0 条")).toBeInTheDocument();
    expect(screen.getByText("1 项")).toBeInTheDocument();
  });

  it("Android App 导出时写入临时文件并打开系统分享", async () => {
    nativeMocks.isNativePlatform.mockReturnValue(true);
    nativeMocks.writeFile.mockResolvedValue({ uri: "content://backup.json" });
    nativeMocks.share.mockResolvedValue({ activityType: "files" });
    storeMocks.exportData.mockResolvedValue(backup);

    render(
      <MemoryRouter>
        <DataPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "下载 JSON 备份" }));

    await waitFor(() => {
      expect(nativeMocks.writeFile).toHaveBeenCalledWith(
        expect.objectContaining({
          directory: "CACHE",
          encoding: "utf8",
          path: "backups/article-reading-backup-2026-07-30.json",
          recursive: true,
        }),
      );
    });
    expect(nativeMocks.share).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "content://backup.json",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "已导出 1 篇文章、0 条高亮和 1 项设置",
    );
  });

  it("支持粘贴自己的 GitHub 仓库网址自动解析 Owner/Repo/Branch 并清除本地同步配置", async () => {
    localStorage.clear();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <MemoryRouter>
        <DataPage />
      </MemoryRouter>,
    );

    const repoInput = screen.getByLabelText(/GitHub 仓库地址/u);
    fireEvent.change(repoInput, {
      target: { value: "https://github.com/alice/my-reading-data/tree/backup" },
    });

    expect(screen.getByLabelText("GitHub 账户名 (Owner)")).toHaveValue("alice");
    expect(screen.getByLabelText("私有数据仓库名 (Repository)")).toHaveValue(
      "my-reading-data",
    );
    expect(screen.getByLabelText("分支 (Branch)")).toHaveValue("backup");

    fireEvent.click(screen.getByRole("button", { name: "清除本地同步配置" }));
    expect(screen.getByLabelText("GitHub 账户名 (Owner)")).toHaveValue("");
    expect(screen.getByLabelText("私有数据仓库名 (Repository)")).toHaveValue("");
  });
});
