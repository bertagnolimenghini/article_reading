import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Article, Highlight } from "../../src/shared/domain";
import type { WordExplanation } from "../../src/shared/ports/translator";

const mockArticle: Article = {
  id: "article-101",
  title: "A Study on Serendipity",
  sourceUrl: "https://example.com/serendipity",
  language: "en",
  contentJson: {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "It was pure serendipity. Youth is ephemeral." },
        ],
      },
    ],
  },
  plainText: "It was pure serendipity. Youth is ephemeral.",
  contentVersion: 1,
  schemaVersion: 1,
  createdAt: "2026-10-18T00:00:00.000Z",
  updatedAt: "2026-10-18T00:00:00.000Z",
};

const mockHighlights: Highlight[] = [
  {
    id: "hl-1",
    articleId: "article-101",
    kind: "word",
    from: 13,
    to: 24,
    selectedText: "serendipity",
    prefixText: "It was pure ",
    suffixText: ". Youth is ephemeral.",
    articleContentVersion: 1,
    createdAt: "2026-10-18T00:01:00.000Z",
    updatedAt: "2026-10-18T00:01:00.000Z",
  },
  {
    id: "hl-2",
    articleId: "article-101",
    kind: "word",
    from: 35,
    to: 44,
    selectedText: "ephemeral",
    prefixText: "It was pure serendipity. Youth is ",
    suffixText: ".",
    note: "短暂的（已有自定义批注）",
    articleContentVersion: 1,
    createdAt: "2026-10-18T00:02:00.000Z",
    updatedAt: "2026-10-18T00:02:00.000Z",
  },
];

const storeMocks = vi.hoisted(() => ({
  getArticle: vi.fn(),
  listHighlightsByArticle: vi.fn(),
  getVocabularyWordByWord: vi.fn(),
  createVocabularyWord: vi.fn(),
  updateVocabularyWord: vi.fn(),
  updateHighlightNote: vi.fn(),
  deleteHighlight: vi.fn(),
  updateHighlightKind: vi.fn(),
  refresh: vi.fn(),
}));

const translatorMocks = vi.hoisted(() => ({
  translate: vi.fn(),
  explainWord: vi.fn(),
  explainWords: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    store: storeMocks,
    translator: translatorMocks,
    refresh: storeMocks.refresh,
  }),
}));

vi.mock("../../src/entrypoints/web/data-hooks", () => ({
  useArticle: () => ({ data: mockArticle, error: null, loading: false }),
  useArticleHighlights: () => ({
    data: mockHighlights,
    error: null,
    loading: false,
  }),
}));

import { ArticleReaderPage } from "../../src/entrypoints/web/pages/article-reader-page";

describe("ArticleReaderPage 批量加入生词本功能", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders '全部加入生词本' button and handles batch addition with single prompt", async () => {
    storeMocks.getVocabularyWordByWord.mockResolvedValue(undefined);
    storeMocks.createVocabularyWord.mockImplementation(async (input) => ({
      ...input,
      id: "vocab-mock",
      stage: 0,
      nextReviewAt: "2026-10-18",
      reviewCount: 0,
      status: "learning",
      createdAt: "2026-10-18",
      updatedAt: "2026-10-18",
    }));
    storeMocks.updateHighlightNote.mockResolvedValue({
      ...mockHighlights[0],
      note: "n. 意外发现好事的能力",
    });

    const explanationMap = new Map<string, WordExplanation>();
    explanationMap.set("serendipity", {
      phonetic: "ˌserənˈdɪpɪti",
      meaning: "n. 意外发现好事的能力",
    });
    translatorMocks.explainWords.mockResolvedValue(explanationMap);

    render(
      <MemoryRouter initialEntries={["/articles/article-101"]}>
        <Routes>
          <Route path="/articles/:articleId" element={<ArticleReaderPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const batchButton = screen.getByRole("button", {
      name: "批量全部加入生词本",
    });
    expect(batchButton).toBeInTheDocument();
    expect(batchButton).toHaveTextContent("全部加入生词本");

    // 点击批量收录
    fireEvent.click(batchButton);

    await waitFor(() => {
      // 验证 explainWords 确实被调用，且仅调用 1 次
      expect(translatorMocks.explainWords).toHaveBeenCalledTimes(1);
    });

    // 验证只把未填写批注的 'serendipity' 发给了 AI，已有批注的 'ephemeral' 零 Token 消耗
    const explainCalls = translatorMocks.explainWords.mock.calls[0]?.[0];
    expect(explainCalls).toEqual([
      {
        word: "serendipity",
        sentence: "It was pure serendipity. Youth is ephemeral.",
      },
    ]);

    await waitFor(() => {
      // 两个词均被收录入库
      expect(storeMocks.createVocabularyWord).toHaveBeenCalledTimes(2);
      // 原无批注的 serendipity 批注被回写
      expect(storeMocks.updateHighlightNote).toHaveBeenCalledWith(
        "hl-1",
        "n. 意外发现好事的能力",
      );
      // 页面呈现成功提示信息
      expect(
        screen.getByText(/已成功批量加入生词本.*已合并为单次提示词节省 Token/),
      ).toBeInTheDocument();
    });
  });
});
