import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import type { Article, Highlight } from "../../src/shared/domain";

const printMocks = vi.hoisted(() => ({
  printCurrentDocument: vi.fn(),
}));

const article: Article = {
  id: "article-1",
  title: "Notes: Reading / Copy",
  sourceUrl: "https://example.com/reading-copy",
  language: "en",
  contentJson: {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Alpha beta." }],
      },
    ],
  },
  plainText: "Alpha beta.",
  contentVersion: 1,
  schemaVersion: 1,
  createdAt: "2026-08-12T01:00:00.000Z",
  updatedAt: "2026-08-12T01:00:00.000Z",
};

const highlight: Highlight = {
  id: "highlight-1",
  articleId: article.id,
  kind: "word",
  from: 1,
  to: 6,
  selectedText: "Alpha",
  prefixText: "",
  suffixText: " beta.",
  note: "个人批注\n\nAI 翻译：阿尔法。",
  articleContentVersion: 1,
  createdAt: "2026-08-12T01:10:00.000Z",
  updatedAt: "2026-08-12T01:10:00.000Z",
};

vi.mock("../../src/integrations/printing/document-printer", () => ({
  printCurrentDocument: printMocks.printCurrentDocument,
}));

vi.mock("../../src/entrypoints/web/data-hooks", () => ({
  useArticle: () => ({ data: article, error: null, loading: false }),
  useArticleHighlights: () => ({
    data: [highlight],
    error: null,
    loading: false,
  }),
}));

import {
  contentStartsWithArticleTitle,
  ReadingCopyPage,
} from "../../src/entrypoints/web/pages/reading-copy-page";

describe("PDF 阅读副本页面", () => {
  beforeEach(() => {
    printMocks.printCurrentDocument.mockReset();
    printMocks.printCurrentDocument.mockResolvedValue(undefined);
  });

  it("正文已经以同名标题开头时不再生成重复标题", () => {
    expect(
      contentStartsWithArticleTitle({
        ...article,
        contentJson: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 1 },
              content: [{ type: "text", text: "Notes:  Reading / Copy" }],
            },
          ],
        },
      }),
    ).toBe(true);
  });

  it("只输出标题、正文与紧凑批注，并打开 PDF 保存界面", async () => {
    render(
      <MemoryRouter initialEntries={["/articles/article-1/export"]}>
        <Routes>
          <Route
            element={<ReadingCopyPage />}
            path="/articles/:articleId/export"
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: article.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/个人批注\s+AI 翻译：阿尔法。/u),
    ).toBeInTheDocument();
    expect(screen.getByText("1 条有内容的批注", { exact: false })).toBeInTheDocument();

    const document = screen.getByRole("article");
    expect(within(document).queryByText("ARTICLE READING · 阅读副本")).not.toBeInTheDocument();
    expect(within(document).queryByText("高亮与批注")).not.toBeInTheDocument();
    expect(within(document).queryByText("导出日期")).not.toBeInTheDocument();
    expect(within(document).queryByText(article.sourceUrl ?? "")).not.toBeInTheDocument();
    expect(within(document).queryByText("正文、高亮与批注阅读副本")).not.toBeInTheDocument();
    expect(within(document).queryByText("批注")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(
        document.querySelector('[data-reading-copy-highlight="1"]'),
      ).not.toBeNull();
      expect(
        document.querySelector('[data-reading-copy-number="1"]'),
      ).not.toBeNull();
    });

    fireEvent.click(screen.getByRole("button", { name: "打印或保存 PDF" }));
    await waitFor(() => {
      expect(printMocks.printCurrentDocument).toHaveBeenCalledWith(
        "Notes- Reading - Copy-阅读副本",
      );
    });
  });
});
