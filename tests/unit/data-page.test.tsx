import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const storeMocks = vi.hoisted(() => ({
  exportData: vi.fn(),
  importData: vi.fn(),
  refresh: vi.fn(),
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
});
