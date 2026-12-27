import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const storeMocks = vi.hoisted(() => ({
  createArticle: vi.fn(),
  refresh: vi.fn(),
  fetchText: vi.fn(),
  correctTranscript: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    refresh: storeMocks.refresh,
    store: {
      createArticle: storeMocks.createArticle,
    },
    pageFetcher: {
      fetchText: storeMocks.fetchText,
    },
    transcriptCorrector: {
      correctTranscript: storeMocks.correctTranscript,
    },
  }),
}));

import { NewArticlePage } from "../../src/entrypoints/web/pages/new-article-page";
import { buildTedHtml, TED_URL } from "../fixtures/ted-page";

describe("Android 剪贴板历史文章导入", () => {
  beforeEach(() => {
    storeMocks.createArticle.mockReset();
    storeMocks.refresh.mockReset();
    storeMocks.fetchText.mockReset();
    storeMocks.correctTranscript.mockReset();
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

  it("允许自定义文章日期并在保存时应用该日期", async () => {
    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    const target = screen.getByRole("textbox", { name: "文章粘贴区域" });
    target.textContent = "指定日期的测试文章\n\n测试正文内容。";
    fireEvent.input(target, { inputType: "insertFromPaste" });

    expect(await screen.findByText("清洗后的文章预览")).toBeInTheDocument();

    const dateInput = screen.getByLabelText("文章日期（可选）");
    expect(dateInput).toBeInTheDocument();
    fireEvent.change(dateInput, { target: { value: "2025-06-15" } });

    const saveButton = screen.getByRole("button", { name: "保存并开始阅读" });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(storeMocks.createArticle).toHaveBeenCalledTimes(1);
    });

    const call = storeMocks.createArticle.mock.calls[0];
    expect(call).toBeDefined();
    const savedArticle = call![0];
    expect(savedArticle.title).toBe("指定日期的测试文章");
    expect(savedArticle.createdAt).toMatch(/^2025-06-15T/);
  });
});

describe("视频链接文稿导入", () => {
  beforeEach(() => {
    storeMocks.createArticle.mockReset();
    storeMocks.refresh.mockReset();
    storeMocks.fetchText.mockReset();
    storeMocks.correctTranscript.mockReset();
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  });

  it("抓取 TED 演讲文稿、本地清理、AI 纠错并自动填充元数据", async () => {
    storeMocks.fetchText.mockResolvedValue(
      buildTedHtml({
        paragraphs: [
          {
            cues: [
              { text: "Um, we train on a large core pus of text." },
            ],
          },
          { cues: [{ text: "(Laughter)" }] },
          {
            cues: [
              { text: "Language is the the uniquely human superpower." },
            ],
          },
        ],
      }),
    );
    storeMocks.correctTranscript.mockResolvedValue([
      "We train on a large corpus of text.",
      "Language is the uniquely human superpower.",
    ]);

    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("视频链接（获取文稿）"), {
      target: { value: TED_URL },
    });
    fireEvent.click(screen.getByRole("button", { name: "获取并整理文稿" }));

    expect(await screen.findByText("清洗后的文章预览")).toBeInTheDocument();
    expect(screen.getByLabelText("文章标题")).toHaveValue(
      "Can AI show us how language works?",
    );
    expect(screen.getByLabelText("来源网址（可选）")).toHaveValue(TED_URL);
    expect(screen.getByLabelText("文章日期（可选）")).toHaveValue("2026-11-20");
    expect(screen.getByLabelText("文章语言")).toHaveValue("en");

    const summary = screen.getByRole("status", { name: "视频文稿整理结果" });
    expect(summary).toHaveTextContent("TED · Jennifer Hu · 2 段");
    expect(summary).toHaveTextContent("删除 1 处非语音标注、1 个填充词、1 个重复词");
    expect(summary).toHaveTextContent("AI 校对：修正 1 处");
    expect(screen.getByText("core pus")).toBeInTheDocument();
    expect(screen.getByText("corpus")).toBeInTheDocument();
    expect(
      screen.getByText(/We train on a large corpus of text\./u),
    ).toBeInTheDocument();
  });

  it("取消勾选 AI 校对时仅做本地清理，不调用大模型", async () => {
    storeMocks.fetchText.mockResolvedValue(buildTedHtml());

    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("视频链接（获取文稿）"), {
      target: { value: TED_URL },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "获取并整理文稿" }));

    expect(await screen.findByText("清洗后的文章预览")).toBeInTheDocument();
    expect(storeMocks.correctTranscript).not.toHaveBeenCalled();
    expect(
      screen.getByRole("status", { name: "视频文稿整理结果" }),
    ).toHaveTextContent("AI 校对：未启用");
  });

  it("不支持的视频链接给出明确提示且不发起网络请求", async () => {
    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("视频链接（获取文稿）"), {
      target: { value: "https://example.com/video/123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "获取并整理文稿" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("暂支持 TED、YouTube");
    expect(storeMocks.fetchText).not.toHaveBeenCalled();
  });

  it("支持 YouTube 链接抓取自动字幕并展示来源与自动识别标记", async () => {
    storeMocks.fetchText
      .mockResolvedValueOnce(
        JSON.stringify({
          playabilityStatus: { status: "OK" },
          videoDetails: {
            title: "But what is a neural network?",
            author: "3Blue1Brown",
          },
          captions: {
            playerCaptionsTracklistRenderer: {
              captionTracks: [
                {
                  baseUrl:
                    "https://www.youtube.com/api/timedtext?v=aircAruvnKk&lang=en&kind=asr",
                  languageCode: "en",
                  kind: "asr",
                  name: { simpleText: "English" },
                },
              ],
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        `<?xml version="1.0" encoding="utf-8"?><timedtext format="3"><body><p t="0" d="2000"><s>This</s><s> is</s><s> a</s><s> neural</s><s> network.</s></p></body></timedtext>`,
      );
    storeMocks.correctTranscript.mockResolvedValue([
      "This is a neural network.",
    ]);

    render(
      <MemoryRouter>
        <NewArticlePage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("视频链接（获取文稿）"), {
      target: { value: "https://youtu.be/aircAruvnKk" },
    });
    fireEvent.click(screen.getByRole("button", { name: "获取并整理文稿" }));

    expect(await screen.findByText("清洗后的文章预览")).toBeInTheDocument();
    expect(screen.getByLabelText("文章标题")).toHaveValue(
      "But what is a neural network?",
    );
    expect(screen.getByLabelText("来源网址（可选）")).toHaveValue(
      "https://www.youtube.com/watch?v=aircAruvnKk",
    );
    const summary = screen.getByRole("status", { name: "视频文稿整理结果" });
    expect(summary).toHaveTextContent("YouTube · 3Blue1Brown · 1 段 · English（自动识别）");
  });
});
