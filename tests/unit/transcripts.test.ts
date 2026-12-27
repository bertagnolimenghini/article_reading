import {
  cleanTranscriptParagraphs,
  extractTedTranscript,
  parseTedTalkUrl,
  parseVideoSourceUrl,
} from "../../src/modules/transcripts";
import { buildTedHtml, TED_URL } from "../fixtures/ted-page";

const reference = parseTedTalkUrl(TED_URL)!;

describe("TED 链接识别", () => {
  it.each([
    [TED_URL],
    ["https://ted.com/talks/jennifer_hu_can_ai_show_us_how_language_works_nov_2026"],
    [`${TED_URL}/transcript?language=zh-cn`],
    [`${TED_URL}?utm_source=share`],
    [`  ${TED_URL}/  `],
  ])("统一为演讲页面地址：%s", (input) => {
    expect(parseTedTalkUrl(input)).toEqual({
      provider: "ted",
      slug: "jennifer_hu_can_ai_show_us_how_language_works_nov_2026",
      pageUrl: TED_URL,
    });
  });

  it.each([
    ["https://www.youtube.com/watch?v=abc"],
    ["https://evil.example/talks/jennifer_hu"],
    ["https://www.ted.com.evil.example/talks/jennifer_hu"],
    ["https://www.ted.com/playlists/123"],
    ["https://www.ted.com/talks/a/b"],
    ["https://www.ted.com/talks/%3Cscript%3E"],
    ["javascript:alert(1)"],
    ["ted.com/talks/jennifer_hu"],
    [""],
  ])("拒绝不受支持的链接：%s", (input) => {
    expect(parseTedTalkUrl(input)).toBeNull();
    expect(parseVideoSourceUrl(input)).toBeNull();
  });
});

describe("TED 文稿提取", () => {
  it("读取标题、演讲者、发布时间、语言和段落字幕", () => {
    const transcript = extractTedTranscript(buildTedHtml(), reference);

    expect(transcript).toMatchObject({
      provider: "ted",
      title: "Can AI show us how language works?",
      speaker: "Jennifer Hu",
      sourceUrl: TED_URL,
      publishedAt: "2026-11-20T15:31:11.000Z",
      languageCode: "en",
    });
    expect(transcript.paragraphs).toHaveLength(3);
    expect(transcript.paragraphs[0]).toEqual([
      "There's an idea in my head\nthat I want to share.",
      "Um, so I'm moving my mouth.",
    ]);
  });

  it("把页面里的标签文字保留为纯文本，不当作 HTML", () => {
    const transcript = extractTedTranscript(
      buildTedHtml({
        title: "<img src=x onerror=alert(1)>Title",
        paragraphs: [{ cues: [{ text: "<script>alert(1)</script> hello" }] }],
      }),
      reference,
    );

    expect(transcript.title).toBe("<img src=x onerror=alert(1)>Title");
    expect(transcript.paragraphs).toEqual([["<script>alert(1)</script> hello"]]);
  });

  it("忽略结构异常的段落与字幕，并拒绝外站规范地址", () => {
    const transcript = extractTedTranscript(
      buildTedHtml({
        canonicalUrl: "https://evil.example/talks/x",
        publishedAt: "not-a-date",
        languageCode: "<bad>",
        paragraphs: [
          null,
          { cues: "oops" },
          { cues: [{ text: 42 }, { text: "  " }, "plain", { text: "kept" }] },
        ],
      }),
      reference,
    );

    expect(transcript.sourceUrl).toBe(TED_URL);
    expect(transcript.publishedAt).toBeNull();
    expect(transcript.languageCode).toBe("en");
    expect(transcript.paragraphs).toEqual([["kept"]]);
  });

  it.each([
    ["", "TED 页面内容为空。"],
    ["<html><body>No data</body></html>", "未在 TED 页面中找到文稿数据"],
    [
      '<script id="__NEXT_DATA__" type="application/json">{not json</script>',
      "TED 页面中的文稿数据格式不正确。",
    ],
    [
      '<script id="__NEXT_DATA__" type="application/json">{"props":1}</script>',
      "TED 页面中的文稿结构无法识别。",
    ],
  ])("页面结构异常时给出明确错误", (html, message) => {
    expect(() => extractTedTranscript(html, reference)).toThrowError(message);
  });

  it("演讲没有文稿或文稿为空时给出明确错误", () => {
    expect(() =>
      extractTedTranscript(buildTedHtml({ translation: null }), reference),
    ).toThrowError("该 TED 演讲暂未提供文稿。");
    expect(() =>
      extractTedTranscript(buildTedHtml({ paragraphs: [] }), reference),
    ).toThrowError("该 TED 演讲的文稿为空。");
  });

  it("超出段落数量上限时拒绝处理", () => {
    const paragraphs = Array.from({ length: 5_001 }, () => ({
      cues: [{ text: "a" }],
    }));
    expect(() =>
      extractTedTranscript(buildTedHtml({ paragraphs }), reference),
    ).toThrowError("TED 文稿段落数量超出可处理范围。");
  });
});

describe("文稿本地整理", () => {
  it("合并字幕换行，删除非语音标注、填充词和相邻重复词", () => {
    const result = cleanTranscriptParagraphs([
      ["There's an idea in my head\nthat I want to share.", "Um, so I'm moving my mouth."],
      ["(Laughter)"],
      ["Language is the the human superpower. (Applause)"],
      ["♪ La la la ♪"],
    ]);

    expect(result.paragraphs).toEqual([
      "There's an idea in my head that I want to share. So I'm moving my mouth.",
      "Language is the human superpower.",
    ]);
    expect(result.stats).toEqual({
      removedSoundTags: 3,
      removedFillers: 1,
      removedRepeats: 1,
    });
  });

  it("保留合法重复词和含有填充音节的正常单词", () => {
    const result = cleanTranscriptParagraphs([
      ["He had had enough, and I said that that was very very human."],
      ["Take an umbrella, uh, to the forum. I I think so."],
    ]);

    expect(result.paragraphs).toEqual([
      "He had had enough, and I said that that was very very human.",
      "Take an umbrella, to the forum. I think so.",
    ]);
    expect(result.stats.removedFillers).toBe(1);
    expect(result.stats.removedRepeats).toBe(1);
  });

  it("保留不属于非语音标注的括号内容", () => {
    const result = cleanTranscriptParagraphs([
      ["Large language models (LLMs) predict words. (Video) Man: Hello."],
    ]);

    expect(result.paragraphs).toEqual([
      "Large language models (LLMs) predict words. Man: Hello.",
    ]);
  });
});
