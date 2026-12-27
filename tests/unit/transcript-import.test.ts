import {
  chunkParagraphs,
  compareTranscriptText,
  importVideoTranscript,
  mergeCorrectedParagraphs,
  UNSUPPORTED_VIDEO_URL_MESSAGE,
  type TranscriptImportProgress,
} from "../../src/modules/transcripts";
import type { PageFetcher } from "../../src/shared/ports/page-fetcher";
import type { TranscriptCorrector } from "../../src/shared/ports/transcript-corrector";
import { buildTedHtml, TED_URL } from "../fixtures/ted-page";

function fetcherReturning(html: string): PageFetcher & { fetchText: ReturnType<typeof vi.fn> } {
  return { fetchText: vi.fn().mockResolvedValue(html) };
}

describe("AI 校对结果合并", () => {
  it("只统计单词变化，忽略大小写和标点", () => {
    const result = compareTranscriptText(
      "the large language mod els can predict the next word",
      "The large language models can predict the next word.",
    );

    expect(result.corrections).toEqual([{ from: "mod els", to: "models" }]);
    expect(result.similarity).toBeGreaterThan(0.8);

    const splitMerge = mergeCorrectedParagraphs(
      ["This is a neural net work trained on hand written digits."],
      ["This is a neural network trained on handwritten digits."],
    );
    expect(splitMerge.rejectedParagraphs).toBe(0);
    expect(splitMerge.corrections).toEqual([
      { from: "net work", to: "network" },
      { from: "hand written", to: "handwritten" },
    ]);
  });

  it("接受识别错误修正（含短段落局部修正），拒绝大幅改写、空段落和段落数量不一致", () => {
    const original = [
      "We train the model on a large core pus of text.",
      "We love gram her.",
      "Language is our uniquely human superpower.",
      "It predicts the next word.",
    ];
    const merged = mergeCorrectedParagraphs(original, [
      "We train the model on a large corpus of text.",
      "We love grammar.",
      "In summary, the speaker argues that people communicate with words.",
      "   ",
    ]);

    expect(merged.paragraphs).toEqual([
      "We train the model on a large corpus of text.",
      "We love grammar.",
      original[2],
      original[3],
    ]);
    expect(merged.corrections).toEqual([
      { from: "core pus", to: "corpus" },
      { from: "gram her", to: "grammar" },
    ]);
    expect(merged.rejectedParagraphs).toBe(2);

    expect(mergeCorrectedParagraphs(original, ["only one"])).toEqual({
      paragraphs: original,
      corrections: [],
      rejectedParagraphs: 4,
    });
  });

  it("按字符上限分组且不拆分段落", () => {
    const chunks = chunkParagraphs(["aaaa", "bbbb", "cccccccccc", "dd"], 8);

    expect(chunks).toEqual([
      { start: 0, paragraphs: ["aaaa", "bbbb"] },
      { start: 2, paragraphs: ["cccccccccc"] },
      { start: 3, paragraphs: ["dd"] },
    ]);
  });
});

describe("视频文稿导入流程", () => {
  it("拒绝不支持的链接且不发起请求", async () => {
    const fetcher = fetcherReturning(buildTedHtml());

    await expect(
      importVideoTranscript("https://www.youtube.com/watch?v=x", { fetcher }),
    ).rejects.toThrowError(UNSUPPORTED_VIDEO_URL_MESSAGE);
    expect(fetcher.fetchText).not.toHaveBeenCalled();
  });

  it("未启用 AI 时只做本地整理", async () => {
    const fetcher = fetcherReturning(buildTedHtml());
    const progress: TranscriptImportProgress[] = [];

    const result = await importVideoTranscript(`${TED_URL}/transcript`, {
      fetcher,
      onProgress: (item) => progress.push(item),
    });

    expect(fetcher.fetchText).toHaveBeenCalledWith(TED_URL);
    expect(result).toMatchObject({
      title: "Can AI show us how language works?",
      speaker: "Jennifer Hu",
      sourceUrl: TED_URL,
      languageCode: "en",
      paragraphs: [
        "There's an idea in my head that I want to share. So I'm moving my mouth.",
        "Language is the human superpower.",
      ],
      cleanup: { removedSoundTags: 1, removedFillers: 1, removedRepeats: 1 },
      correction: { status: "skipped", corrections: [] },
    });
    expect(progress).toEqual([{ stage: "fetching" }, { stage: "cleaning" }]);
  });

  it("启用 AI 时只发送清理后的段落，并合并通过校验的修正", async () => {
    const fetcher = fetcherReturning(
      buildTedHtml({
        paragraphs: [
          { cues: [{ text: "The model reads a large core pus of text." }] },
          { cues: [{ text: "It slowly learns gram her rules from many examples." }] },
        ],
      }),
    );
    const corrector: TranscriptCorrector = {
      correctTranscript: vi.fn().mockResolvedValue([
        "The model reads a large corpus of text.",
        "It slowly learns grammar rules from many examples.",
      ]),
    };

    const result = await importVideoTranscript(TED_URL, { fetcher, corrector });

    expect(corrector.correctTranscript).toHaveBeenCalledWith([
      "The model reads a large core pus of text.",
      "It slowly learns gram her rules from many examples.",
    ]);
    expect(result.paragraphs).toEqual([
      "The model reads a large corpus of text.",
      "It slowly learns grammar rules from many examples.",
    ]);
    expect(result.correction).toMatchObject({
      status: "applied",
      corrections: [
        { from: "core pus", to: "corpus" },
        { from: "gram her", to: "grammar" },
      ],
      rejectedParagraphs: 0,
      totalChunks: 1,
    });
  });

  it("AI 失败时保留本地整理结果并说明原因", async () => {
    const fetcher = fetcherReturning(buildTedHtml());
    const corrector: TranscriptCorrector = {
      correctTranscript: vi.fn().mockRejectedValue(new Error("网络错误。")),
    };

    const result = await importVideoTranscript(TED_URL, { fetcher, corrector });

    expect(result.paragraphs).toEqual([
      "There's an idea in my head that I want to share. So I'm moving my mouth.",
      "Language is the human superpower.",
    ]);
    expect(result.correction.status).toBe("failed");
    expect(result.correction.message).toContain("网络错误。");
  });

  it("长文稿分组校对，部分失败时其余分组仍然生效", async () => {
    const long = Array.from({ length: 1_400 }, (_, index) => `w${index}`).join(" ");
    const fetcher = fetcherReturning(
      buildTedHtml({
        paragraphs: [
          { cues: [{ text: `${long} alpha` }] },
          { cues: [{ text: `${long} beta` }] },
        ],
      }),
    );
    const correctTranscript = vi
      .fn()
      .mockResolvedValueOnce([`${long} alpha.`])
      .mockRejectedValueOnce(new Error("超时。"));

    const result = await importVideoTranscript(TED_URL, {
      fetcher,
      corrector: { correctTranscript },
    });

    expect(correctTranscript).toHaveBeenCalledTimes(2);
    expect(result.paragraphs).toEqual([`${long} alpha.`, `${long} beta`]);
    expect(result.correction).toMatchObject({
      status: "partial",
      failedChunks: 1,
      totalChunks: 2,
    });
  });

  it("抓取失败时给出带原因的错误", async () => {
    const fetcher: PageFetcher = {
      fetchText: vi.fn().mockRejectedValue(new Error("网站返回状态码 500。")),
    };

    await expect(importVideoTranscript(TED_URL, { fetcher })).rejects.toThrowError(
      "获取视频页面失败：网站返回状态码 500。",
    );
  });
});
