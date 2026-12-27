import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const storeMocks = vi.hoisted(() => ({
  listVocabulary: vi.fn(),
  reviewVocabularyWord: vi.fn(),
  deleteVocabularyWord: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    store: storeMocks,
  }),
}));

import { ReviewPage } from "../../src/entrypoints/web/pages/review-page";

describe("ReviewPage 艾宾浩斯复习页面", () => {
  beforeEach(() => {
    storeMocks.listVocabulary.mockReset();
    storeMocks.reviewVocabularyWord.mockReset();
    storeMocks.deleteVocabularyWord.mockReset();
  });

  it("renders empty state when there are no due words", async () => {
    storeMocks.listVocabulary.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <ReviewPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("今日复习任务已达成！")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "艾宾浩斯背单词" })).toBeInTheDocument();
  });

  it("renders flashcard and handles review feedback", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const mockWord = {
      id: "vocab-1",
      word: "hypothesis",
      phonetic: "/haɪˈpɒθ.ə.sɪs/",
      meaning: "假设，假说",
      sourceSentence: "The hypothesis was tested thoroughly.",
      stage: 0,
      nextReviewAt: today,
      reviewCount: 0,
      status: "learning" as const,
      createdAt: "2026-10-11T00:00:00.000Z",
      updatedAt: "2026-10-11T00:00:00.000Z",
    };
    storeMocks.listVocabulary.mockResolvedValueOnce([mockWord]).mockResolvedValueOnce([]);
    storeMocks.reviewVocabularyWord.mockResolvedValue({
      ...mockWord,
      stage: 1,
      reviewCount: 1,
    });

    render(
      <MemoryRouter>
        <ReviewPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "hypothesis" }),
    ).toBeInTheDocument();
    expect(screen.getByText("[/haɪˈpɒθ.ə.sɪs/]")).toBeInTheDocument();

    // 点击卡片翻转
    const card = screen.getByRole("button", { name: /进度 1 \/ 1/ });
    fireEvent.click(card);

    // 翻转后看到释义与三档操作按钮
    expect(screen.getByText("假设，假说")).toBeInTheDocument();
    const rememberButton = screen.getByRole("button", { name: /记住了/ });
    expect(rememberButton).toBeInTheDocument();

    // 点击记住了
    fireEvent.click(rememberButton);
    expect(storeMocks.reviewVocabularyWord).toHaveBeenCalledWith("vocab-1", "remembered");

    // 等待复习完成提示呈现，消除 act 告警
    expect(await screen.findByText("今日复习任务已达成！")).toBeInTheDocument();
  });

  it("supports keyboard shortcuts and vocabulary search", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const mockWord = {
      id: "vocab-2",
      word: "paradigm",
      phonetic: "ˈpær.ə.daɪm",
      meaning: "范式，典范",
      sourceSentence: "A new paradigm shifts the field.",
      stage: 1,
      nextReviewAt: today,
      reviewCount: 1,
      status: "learning" as const,
      createdAt: "2026-10-11T00:00:00.000Z",
      updatedAt: "2026-10-11T00:00:00.000Z",
    };
    storeMocks.listVocabulary.mockResolvedValue([mockWord]);

    render(
      <MemoryRouter>
        <ReviewPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "paradigm" }),
    ).toBeInTheDocument();

    // 快捷键 Space 翻转卡片
    fireEvent.keyDown(window, { code: "Space" });
    expect(await screen.findByText("范式，典范")).toBeInTheDocument();

    // 切换到生词库 Tab 并进行搜索
    const allTab = screen.getByRole("button", { name: /生词库/ });
    fireEvent.click(allTab);

    const searchInput = await screen.findByPlaceholderText("搜索生词、音标或中文释义…");
    expect(searchInput).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: "paradigm" } });
    expect(screen.getByText("paradigm")).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "nonexistent_word" } });
    expect(screen.getByText("未找到匹配的生词")).toBeInTheDocument();
  });

  it("opens bulk import panel, shows format guide, and supports 1-click sample filler", async () => {
    storeMocks.listVocabulary.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <ReviewPage />
      </MemoryRouter>,
    );

    // 切换到生词库
    const allTab = await screen.findByRole("button", { name: /生词库/ });
    fireEvent.click(allTab);

    // 点击批量导入
    const bulkToggle = await screen.findByRole("button", { name: "批量导入" });
    fireEvent.click(bulkToggle);

    // 格式指南可见
    expect(screen.getByText("批量导入格式说明")).toBeInTheDocument();
    expect(screen.getByText(/每行一词 · 竖线或 Tab 分隔/)).toBeInTheDocument();

    // 点击“填入文本示例”
    const fillSampleBtn = screen.getByRole("button", { name: "填入文本示例" });
    fireEvent.click(fillSampleBtn);

    const textarea = screen.getByLabelText("批量导入单词文本") as HTMLTextAreaElement;
    expect(textarea.value).toContain("ephemeral");

    // 点击“解析预览”
    const parseBtn = screen.getByRole("button", { name: "解析预览" });
    fireEvent.click(parseBtn);

    // 验证预览解析出单词
    expect(await screen.findByText("已解析 3 个单词")).toBeInTheDocument();
    expect(screen.getByText("ephemeral")).toBeInTheDocument();
  });
});
