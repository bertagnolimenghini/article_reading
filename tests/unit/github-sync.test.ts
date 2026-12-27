import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  base64ToUtf8,
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_PATH,
  DEFAULT_GITHUB_REPO,
  GithubSyncService,
  mergeArticles,
  mergeCheckIns,
  mergeHighlights,
  mergeVocabulary,
  parseGithubRepoAddress,
  utf8ToBase64,
} from "../../src/integrations/github";
import type { Article, BackupFile, CheckInRecord, Highlight, VocabularyWord } from "../../src/shared/domain";

function createArticle(id: string, title: string, updatedAt: string): Article {
  return {
    id,
    title,
    sourceUrl: null,
    language: "zh",
    contentJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: title }] }] },
    plainText: title,
    contentVersion: 1,
    schemaVersion: 1,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt,
  };
}

describe("GitHub 同步模块与增量合并", () => {
  describe("UTF-8 Base64 安全编解码", () => {
    it("正确编解码包含中文和特殊符号的文本", () => {
      const text = "你好，世界！这是一篇测试文章 🚀 <>&'\"";
      const encoded = utf8ToBase64(text);
      expect(typeof encoded).toBe("string");
      const decoded = base64ToUtf8(encoded);
      expect(decoded).toBe(text);
    });
  });

  describe("mergeArticles 增量合并", () => {
    it("无损保留本地独有文章，并增量合入远端新增文章", () => {
      const local = [createArticle("a1", "本地独有", "2026-10-10T10:00:00.000Z")];
      const remote = [createArticle("a2", "远端新增", "2026-10-11T10:00:00.000Z")];

      const { articles, added, updated } = mergeArticles(local, remote);
      expect(added).toBe(1);
      expect(updated).toBe(0);
      expect(articles).toHaveLength(2);
      expect(articles.map((a) => a.id)).toContain("a1");
      expect(articles.map((a) => a.id)).toContain("a2");
    });

    it("同 ID 文章更新时间冲突时，选择较新的一方", () => {
      const local = [createArticle("a1", "旧标题", "2026-10-10T10:00:00.000Z")];
      const remote = [createArticle("a1", "最新修改标题", "2026-10-12T10:00:00.000Z")];

      const { articles, updated } = mergeArticles(local, remote);
      expect(updated).toBe(1);
      expect(articles[0]?.title).toBe("最新修改标题");

      // 反向情况：本地较新时保持本地
      const localNewer = [createArticle("a1", "本地更新", "2026-10-13T10:00:00.000Z")];
      const outcome = mergeArticles(localNewer, remote);
      expect(outcome.updated).toBe(0);
      expect(outcome.articles[0]?.title).toBe("本地更新");
    });
  });

  describe("mergeHighlights 增量合并", () => {
    it("合并高亮并保留带有批注的版本", () => {
      const localHighlight: Highlight = {
        id: "h1",
        articleId: "a1",
        kind: "word",
        from: 0,
        to: 5,
        selectedText: "hello",
        prefixText: "",
        suffixText: "",
        articleContentVersion: 1,
        createdAt: "2026-10-10T10:00:00.000Z",
        updatedAt: "2026-10-10T10:00:00.000Z",
      };

      const remoteHighlight: Highlight = {
        ...localHighlight,
        note: "重要单词",
        updatedAt: "2026-10-11T10:00:00.000Z",
      };

      const { highlights } = mergeHighlights([localHighlight], [remoteHighlight]);
      expect(highlights).toHaveLength(1);
      expect(highlights[0]?.note).toBe("重要单词");
    });
  });

  describe("mergeVocabulary 与 mergeCheckIns", () => {
    it("生词合并保留更高学习阶段与最新进度", () => {
      const localWord: VocabularyWord = {
        id: "v1",
        word: "ambiguous",
        meaning: "模棱两可的",
        sourceSentence: "It is ambiguous.",
        stage: 1,
        nextReviewAt: "2026-10-11",
        reviewCount: 2,
        status: "learning",
        createdAt: "2026-10-10T10:00:00.000Z",
        updatedAt: "2026-10-10T10:00:00.000Z",
      };

      const remoteWord: VocabularyWord = {
        ...localWord,
        stage: 3,
        reviewCount: 5,
        updatedAt: "2026-10-12T10:00:00.000Z",
      };

      const { vocabulary } = mergeVocabulary([localWord], [remoteWord]);
      expect(vocabulary).toHaveLength(1);
      expect(vocabulary[0]?.stage).toBe(3);
      expect(vocabulary[0]?.reviewCount).toBe(5);
    });

    it("打卡记录合并两端打卡天数与学习数最大值", () => {
      const localCheckIn: CheckInRecord = {
        id: "c1",
        date: "2026-10-12",
        reviewedCount: 5,
        learnedCount: 2,
        readArticlesCount: 1,
        isCompleted: false,
      };

      const remoteCheckIn: CheckInRecord = {
        id: "c2",
        date: "2026-10-12",
        reviewedCount: 10,
        learnedCount: 4,
        readArticlesCount: 1,
        isCompleted: true,
        completedAt: "2026-10-12T08:00:00.000Z",
        note: "今日复习完成",
      };

      const { checkIns } = mergeCheckIns([localCheckIn], [remoteCheckIn]);
      expect(checkIns).toHaveLength(1);
      expect(checkIns[0]?.isCompleted).toBe(true);
      expect(checkIns[0]?.reviewedCount).toBe(10);
      expect(checkIns[0]?.learnedCount).toBe(4);
      expect(checkIns[0]?.note).toBe("今日复习完成");
    });
  });

  describe("parseGithubRepoAddress 仓库地址解析", () => {
    it.each([
      ["https://github.com/alice/my-reading-data", { owner: "alice", repo: "my-reading-data" }],
      ["https://github.com/alice/my-reading-data.git", { owner: "alice", repo: "my-reading-data" }],
      [
        "https://github.com/alice/my-reading-data/tree/sync-v2",
        { owner: "alice", repo: "my-reading-data", branch: "sync-v2" },
      ],
      ["git@github.com:alice/my-reading-data.git", { owner: "alice", repo: "my-reading-data" }],
      ["alice/my-reading-data", { owner: "alice", repo: "my-reading-data" }],
    ])("正确解析用户仓库地址：%s", (input, expected) => {
      expect(parseGithubRepoAddress(input)).toEqual(expected);
    });

    it.each([
      [""],
      ["https://gitlab.com/alice/repo"],
      ["https://github.com/only-owner"],
      ["not a repo"],
    ])("拒绝非法或非 GitHub 地址：%s", (input) => {
      expect(parseGithubRepoAddress(input)).toBeNull();
    });
  });

  describe("GithubSyncService API 调用", () => {
    const service = new GithubSyncService();
    const config = {
      token: "test_token_123",
      owner: "demo-owner",
      repo: "my-private-reading-data",
      branch: DEFAULT_GITHUB_BRANCH,
      path: DEFAULT_GITHUB_PATH,
    };

    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("开源默认不包含个人仓库名，未配置 owner/repo 时拒绝发起请求", async () => {
      expect(DEFAULT_GITHUB_OWNER).toBe("");
      expect(DEFAULT_GITHUB_REPO).toBe("");
      await expect(
        service.fetchRemoteFile({
          ...config,
          owner: "",
          repo: "",
        }),
      ).rejects.toThrowError("私有数据仓库名");
    });

    it("fetchRemoteFile 在 404 时返回 null", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        status: 404,
        ok: false,
      });

      const res = await service.fetchRemoteFile(config);
      expect(res).toBeNull();
    });

    it("pushIncremental 成功提交更新并执行增量合并", async () => {
      const localBackup: BackupFile = {
        formatVersion: 3,
        exportedAt: "2026-10-12T10:00:00.000Z",
        articles: [createArticle("a1", "本地文章", "2026-10-12T10:00:00.000Z")],
        highlights: [],
        settings: [],
      };

      // Mock 1: GET 返回 404（初次创建）
      // Mock 2: PUT 返回 201 成功
      global.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          status: 404,
          ok: false,
        })
        .mockResolvedValueOnce({
          status: 201,
          ok: true,
          json: async () => ({
            commit: { sha: "abc1234", html_url: "https://github.com/commit/abc" },
          }),
        });

      const { result, mergedBackup } = await service.pushIncremental(
        config,
        localBackup,
      );

      expect(result.success).toBe(true);
      expect(result.commitSha).toBe("abc1234");
      expect(mergedBackup.articles).toHaveLength(1);
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it("pullIncremental 成功拉取远端数据并执行增量合并", async () => {
      const localBackup: BackupFile = {
        formatVersion: 3,
        exportedAt: "2026-10-12T10:00:00.000Z",
        articles: [createArticle("a1", "本地独有文章", "2026-10-12T10:00:00.000Z")],
        highlights: [],
        settings: [],
      };

      const remoteBackup: BackupFile = {
        formatVersion: 3,
        exportedAt: "2026-10-12T11:00:00.000Z",
        articles: [createArticle("a2", "远端新增文章", "2026-10-12T11:00:00.000Z")],
        highlights: [],
        settings: [],
      };

      global.fetch = vi.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          sha: "sha_remote",
          content: utf8ToBase64(JSON.stringify(remoteBackup)),
        }),
      });

      const { result, mergedBackup } = await service.pullIncremental(
        config,
        localBackup,
      );

      expect(result.success).toBe(true);
      expect(mergedBackup.articles).toHaveLength(2);
      expect(mergedBackup.articles.map((a) => a.id)).toContain("a1");
      expect(mergedBackup.articles.map((a) => a.id)).toContain("a2");
    });
  });
});
