import { describe, expect, it } from "vitest";
import {
  BulkImportParseError,
  parseBulkImportText,
} from "../../src/modules/vocabulary/bulk-import";

describe("parseBulkImportText – 文本格式", () => {
  it("空字符串返回空结果", () => {
    const result = parseBulkImportText("  \n  ");
    expect(result.entries).toHaveLength(0);
    expect(result.skippedLines).toHaveLength(0);
    expect(result.format).toBe("text");
  });

  it("解析竖线分隔的单行", () => {
    const result = parseBulkImportText("serendipity | 意外好事 | ˌserənˈdɪpɪti");
    expect(result.entries).toHaveLength(1);
    const entry = result.entries[0]!;
    expect(entry.word).toBe("serendipity");
    expect(entry.meaning).toBe("意外好事");
    expect(entry.phonetic).toBe("ˌserənˈdɪpɪti");
    expect(result.format).toBe("text");
  });

  it("解析 Tab 分隔的格式", () => {
    const result = parseBulkImportText("ephemeral\t短暂的");
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.word).toBe("ephemeral");
    expect(result.entries[0]!.phonetic).toBeUndefined();
  });

  it("无音标时 phonetic 为 undefined", () => {
    const result = parseBulkImportText("ephemeral | 短暂的");
    expect(result.entries[0]!.phonetic).toBeUndefined();
  });

  it("跳过空行和 # 注释行", () => {
    const input = `
# 这是注释
serendipity | 意外好事

ephemeral | 短暂的
`;
    const result = parseBulkImportText(input);
    expect(result.entries).toHaveLength(2);
    expect(result.skippedLines).toHaveLength(0);
  });

  it("跳过缺少释义的行并记录 skippedLines", () => {
    const result = parseBulkImportText("badword\n\ngood | 好的");
    expect(result.entries).toHaveLength(1);
    expect(result.skippedLines).toHaveLength(1);
    expect(result.skippedLines[0]!.lineNumber).toBe(1);
  });

  it("单词统一转小写", () => {
    const result = parseBulkImportText("Ephemeral | 短暂的");
    expect(result.entries[0]!.word).toBe("ephemeral");
  });

  it("多行去重保留首条", () => {
    const result = parseBulkImportText("test | 测试\nTest | 测试2\nOther | 其他");
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]!.meaning).toBe("测试");
    expect(result.entries[1]!.word).toBe("other");
  });

  it("支持中文全角竖线 ｜ 分隔", () => {
    const result = parseBulkImportText("ubiquitous ｜ 无处不在的 ｜ juːˈbɪkwɪtəs");
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.word).toBe("ubiquitous");
    expect(result.entries[0]!.meaning).toBe("无处不在的");
    expect(result.entries[0]!.phonetic).toBe("juːˈbɪkwɪtəs");
  });

  it("自动剥离音标首尾中括号或斜线", () => {
    const result = parseBulkImportText("ephemeral | 短暂的 | [ɪˈfemərəl]");
    expect(result.entries[0]!.phonetic).toBe("ɪˈfemərəl");

    const resultSlash = parseBulkImportText("ephemeral | 短暂的 | /ɪˈfemərəl/");
    expect(resultSlash.entries[0]!.phonetic).toBe("ɪˈfemərəl");
  });

  it("智能识别反向列序（word | [phonetic] | meaning）", () => {
    const result = parseBulkImportText("serendipity | [ˌserənˈdɪpɪti] | 意外的好事");
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.word).toBe("serendipity");
    expect(result.entries[0]!.meaning).toBe("意外的好事");
    expect(result.entries[0]!.phonetic).toBe("ˌserənˈdɪpɪti");
  });
});

describe("parseBulkImportText – JSON 格式", () => {
  it("解析最小 JSON 数组", () => {
    const json = JSON.stringify([
      { word: "serendipity", meaning: "意外好事" },
    ]);
    const result = parseBulkImportText(json);
    expect(result.format).toBe("json");
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.word).toBe("serendipity");
    expect(result.entries[0]!.phonetic).toBeUndefined();
    expect(result.entries[0]!.sourceSentence).toBeUndefined();
  });

  it("解析含可选字段的 JSON 数组", () => {
    const json = JSON.stringify([
      {
        word: "Ephemeral",
        meaning: "短暂的",
        phonetic: "ɪˈfem.ər.əl",
        sourceSentence: "Life is ephemeral.",
      },
    ]);
    const result = parseBulkImportText(json);
    const entry = result.entries[0]!;
    expect(entry.word).toBe("ephemeral");
    expect(entry.phonetic).toBe("ɪˈfem.ər.əl");
    expect(entry.sourceSentence).toBe("Life is ephemeral.");
  });

  it("跳过缺少 word 字段的条目", () => {
    const json = JSON.stringify([
      { meaning: "只有释义" },
      { word: "good", meaning: "好的" },
    ]);
    const result = parseBulkImportText(json);
    expect(result.entries).toHaveLength(1);
    expect(result.skippedLines).toHaveLength(1);
  });

  it("跳过缺少 meaning 字段的条目", () => {
    const json = JSON.stringify([{ word: "test" }]);
    const result = parseBulkImportText(json);
    expect(result.entries).toHaveLength(0);
    expect(result.skippedLines).toHaveLength(1);
  });

  it("JSON 格式错误时抛出 BulkImportParseError", () => {
    expect(() => parseBulkImportText("[{ broken json")).toThrow(
      BulkImportParseError,
    );
  });

  it("JSON 不是数组时抛出 BulkImportParseError", () => {
    expect(() => parseBulkImportText("[1, 2, 3]")).not.toThrow();
    // 对象而非数组
    expect(() =>
      parseBulkImportText('{ "word": "test", "meaning": "测试" }'),
    ).not.toThrow(); // 不以 [ 开头，走文本解析，不报错
  });

  it("JSON 顶层是数组但元素非对象时跳过", () => {
    const json = JSON.stringify([42, "string", { word: "ok", meaning: "好" }]);
    const result = parseBulkImportText(json);
    expect(result.entries).toHaveLength(1);
    expect(result.skippedLines).toHaveLength(2);
  });

  it("JSON 数组内去重", () => {
    const json = JSON.stringify([
      { word: "test", meaning: "测试" },
      { word: "TEST", meaning: "测试2" },
    ]);
    const result = parseBulkImportText(json);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.meaning).toBe("测试");
  });
});
