import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const storeMocks = vi.hoisted(() => ({
  createArticle: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    refresh: storeMocks.refresh,
    store: {
      createArticle: storeMocks.createArticle,
    },
  }),
}));

import { NewArticlePage } from "../../src/entrypoints/web/pages/new-article-page";

describe("Android 剪贴板历史文章导入", () => {
  beforeEach(() => {
    storeMocks.createArticle.mockReset();
    storeMocks.refresh.mockReset();
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  });

  it("普通 input 事件提交纯文本时按换行生成预览", async () => {
    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    const target = screen.getByRole("textbox", { name: "文章粘贴区域" });
    target.textContent = "安卓剪贴板标题\n\n第一段正文。\n第二行正文。";
    fireEvent.input(target, { inputType: "insertFromPaste" });

    expect(await screen.findByText("清洗后的文章预览")).toBeInTheDocument();
    expect(screen.getByLabelText("文章标题")).toHaveValue("安卓剪贴板标题");
    await waitFor(() => {
      expect(document.querySelectorAll(".reading-document p")).toHaveLength(2);
    });
    expect(screen.getByText(/第一段正文。/u)).toBeInTheDocument();
    expect(screen.getByText(/第二行正文。/u)).toBeInTheDocument();
  });

  it("普通 input 事件带受支持 HTML 时保留标题和粗体", async () => {
    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    const target = screen.getByRole("textbox", { name: "文章粘贴区域" });
    target.innerHTML =
      "<h1>剪贴板格式标题</h1><p>这段包含<strong>重点</strong>格式。</p>";
    fireEvent.input(target, { inputType: "insertFromPaste" });

    expect(
      await screen.findByRole("heading", { name: "剪贴板格式标题" }),
    ).toBeInTheDocument();
    expect(screen.getByText("重点").closest("strong")).not.toBeNull();
  });
});
