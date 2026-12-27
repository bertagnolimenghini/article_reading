import type { BackupFile } from "../../shared/domain";
import { parseBackupJson } from "../storage";
import { mergeBackupData } from "./merge";
import type { GithubSyncConfig, GithubSyncResult, MergeStats } from "./types";

export const DEFAULT_GITHUB_OWNER = "";
export const DEFAULT_GITHUB_REPO = "";
export const DEFAULT_GITHUB_BRANCH = "main";
export const DEFAULT_GITHUB_PATH = "data/article-reading-sync.json";

const STORAGE_KEY_GITHUB_CONFIG = "article_reading_github_sync_config";

const GITHUB_OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/u;
const GITHUB_REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/u;

export interface ParsedGithubRepoAddress {
  owner: string;
  repo: string;
  branch?: string;
}

/**
 * 解析用户填写的 GitHub 仓库地址。
 *
 * 支持：
 * - `https://github.com/owner/repo`
 * - `https://github.com/owner/repo.git`
 * - `https://github.com/owner/repo/tree/branch`
 * - `git@github.com:owner/repo.git`
 * - `owner/repo`
 */
export function parseGithubRepoAddress(
  input: string,
): ParsedGithubRepoAddress | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  let owner = "";
  let repo = "";
  let branch: string | undefined;

  const sshMatch = /^git@github\.com:([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/iu.exec(
    trimmed,
  );
  if (sshMatch) {
    owner = sshMatch[1] ?? "";
    repo = sshMatch[2] ?? "";
  } else if (/^https?:\/\//iu.test(trimmed)) {
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") {
      return null;
    }
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length < 2) {
      return null;
    }
    owner = segments[0] ?? "";
    repo = (segments[1] ?? "").replace(/\.git$/iu, "");
    if (segments[2] === "tree" && segments[3]) {
      branch = segments.slice(3).join("/");
    }
  } else {
    const clean = trimmed.replace(/^\/+|\/+$/gu, "");
    const parts = clean.split("/");
    if (parts.length !== 2) {
      return null;
    }
    owner = parts[0] ?? "";
    repo = (parts[1] ?? "").replace(/\.git$/iu, "");
  }

  if (
    !GITHUB_OWNER_PATTERN.test(owner) ||
    !GITHUB_REPO_PATTERN.test(repo) ||
    repo === "." ||
    repo === ".."
  ) {
    return null;
  }

  return branch ? { owner, repo, branch } : { owner, repo };
}

/**
 * 清洗与规整用户填写的 GitHub Token（剥离多余空格以及可能误粘的 Bearer/token 前缀）
 */
export function normalizeGithubToken(token: string): string {
  return token.trim().replace(/^(bearer|token)\s+/i, "").trim();
}

/**
 * 跨浏览器与 WebView 安全处理包含中文 UTF-8 字符串的 Base64 编码
 */
export function utf8ToBase64(str: string): string {
  return btoa(
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16)),
    ),
  );
}

/**
 * 跨浏览器与 WebView 安全解码包含中文 UTF-8 字符串的 Base64 编码
 */
export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, "");
  return decodeURIComponent(
    Array.prototype.map
      .call(atob(clean), (c: string) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join(""),
  );
}

export class GithubSyncService {
  /**
   * 从本地缓存或默认值加载配置
   */
  static loadConfig(): GithubSyncConfig {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_GITHUB_CONFIG);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<GithubSyncConfig>;
        return {
          token: parsed.token || "",
          owner: parsed.owner || DEFAULT_GITHUB_OWNER,
          repo: parsed.repo || DEFAULT_GITHUB_REPO,
          branch: parsed.branch || DEFAULT_GITHUB_BRANCH,
          path: parsed.path || DEFAULT_GITHUB_PATH,
        };
      }
    } catch {
      // 忽略存储读取异常
    }

    return {
      token: "",
      owner: DEFAULT_GITHUB_OWNER,
      repo: DEFAULT_GITHUB_REPO,
      branch: DEFAULT_GITHUB_BRANCH,
      path: DEFAULT_GITHUB_PATH,
    };
  }

  /**
   * 将配置安全保存到本地
   */
  static saveConfig(config: GithubSyncConfig): void {
    try {
      localStorage.setItem(STORAGE_KEY_GITHUB_CONFIG, JSON.stringify(config));
    } catch {
      // 忽略存储写入异常
    }
  }

  /**
   * 清除本机保存的 GitHub 同步配置（包含 Token 与仓库地址）
   */
  static clearConfig(): GithubSyncConfig {
    try {
      localStorage.removeItem(STORAGE_KEY_GITHUB_CONFIG);
    } catch {
      // 忽略存储清除异常
    }
    return {
      token: "",
      owner: DEFAULT_GITHUB_OWNER,
      repo: DEFAULT_GITHUB_REPO,
      branch: DEFAULT_GITHUB_BRANCH,
      path: DEFAULT_GITHUB_PATH,
    };
  }

  /**
   * 从 GitHub 获取远程备份文件
   */
  async fetchRemoteFile(
    config: GithubSyncConfig,
  ): Promise<{ backup: BackupFile; sha: string } | null> {
    const token = normalizeGithubToken(config.token);
    if (!token) {
      throw new Error("请先配置 GitHub Personal Access Token (PAT)");
    }
    const owner = config.owner.trim();
    const repo = config.repo.trim();
    if (!owner || !repo) {
      throw new Error("请先配置 GitHub 账户名（Owner）和私有数据仓库名（Repository）");
    }

    const normalizedPath = config.path.trim().replace(/^\/+/u, "") || DEFAULT_GITHUB_PATH;
    const normalizedBranch = config.branch.trim() || DEFAULT_GITHUB_BRANCH;

    const url = `https://api.github.com/repos/${encodeURIComponent(
      owner,
    )}/${encodeURIComponent(repo)}/contents/${normalizedPath}?ref=${encodeURIComponent(
      normalizedBranch,
    )}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github.v3+json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 404) {
      // 远端文件尚未创建
      return null;
    }

    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      const detail = errJson?.message || response.statusText;
      throw new Error(`无法读取 GitHub 远端数据 (${response.status}): ${detail}`);
    }

    const data = (await response.json()) as { content: string; sha: string };
    const rawJson = base64ToUtf8(data.content);

    let backup: BackupFile | null = null;
    if (rawJson.trim()) {
      try {
        const backupPreview = parseBackupJson(rawJson);
        backup = backupPreview.backup;
      } catch {
        // 远端文件内容可能为空或非标准 JSON，保留 sha 以便后续 push 能够更新此文件
        backup = null;
      }
    }

    return {
      backup: backup as unknown as BackupFile,
      sha: data.sha,
    };
  }

  /**
   * 执行增量提交（Push to GitHub）：
   * 1. 尝试拉取远端文件；
   * 2. 执行双向无损增量合并；
   * 3. 提交新 commit 到 GitHub；
   * 4. 返回合并后的备份与统计结果。
   */
  async pushIncremental(
    config: GithubSyncConfig,
    localData: BackupFile,
  ): Promise<{ result: GithubSyncResult; mergedBackup: BackupFile }> {
    const remote = await this.fetchRemoteFile(config);

    let mergedBackup: BackupFile;
    let stats: MergeStats;

    if (remote && remote.backup) {
      const mergeOutcome = mergeBackupData(localData, remote.backup);
      mergedBackup = mergeOutcome.merged;
      stats = mergeOutcome.stats;
    } else {
      mergedBackup = {
        ...localData,
        exportedAt: new Date().toISOString(),
      };
      stats = {
        addedArticles: 0,
        updatedArticles: 0,
        totalArticles: localData.articles.length,
        addedHighlights: 0,
        updatedHighlights: 0,
        totalHighlights: localData.highlights.length,
        addedVocabulary: 0,
        updatedVocabulary: 0,
        totalVocabulary: (localData.vocabulary || []).length,
        mergedCheckIns: (localData.checkIns || []).length,
        totalCheckIns: (localData.checkIns || []).length,
      };
    }

    const serialized = JSON.stringify(mergedBackup, null, 2);
    const base64Content = utf8ToBase64(serialized);

    const owner = config.owner.trim();
    const repo = config.repo.trim();
    const normalizedPath = config.path.trim().replace(/^\/+/u, "") || DEFAULT_GITHUB_PATH;
    const normalizedBranch = config.branch.trim() || DEFAULT_GITHUB_BRANCH;

    const url = `https://api.github.com/repos/${encodeURIComponent(
      owner,
    )}/${encodeURIComponent(repo)}/contents/${normalizedPath}`;

    const body: Record<string, unknown> = {
      message: `Sync reading data: incremental update (${new Date().toLocaleDateString("zh-CN")})`,
      content: base64Content,
      branch: normalizedBranch,
    };

    if (remote?.sha) {
      body.sha = remote.sha;
    }

    const token = normalizeGithubToken(config.token);
    const response = await fetch(url, {
      method: "PUT",
      headers: {
        Accept: "application/vnd.github.v3+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      const detail = errJson?.message || response.statusText;
      if (response.status === 404) {
        throw new Error(
          `提交至 GitHub 失败 (404: Not Found)。\n原因排查：\n1. Token 权限不足：对于私有仓库，GitHub 在 Token 无权时会安全伪装为 404。请检查 Token 是否勾选了“repo”权限（若是 Fine-grained Token，需在 Repository access 中勾选本仓库，并将 Contents 权限设为 Read and write）；\n2. 仓库名或账户名拼写：请确认 Owner (${config.owner}) 和 Repo (${config.repo}，注意是下划线) 正确无误。`
        );
      }
      throw new Error(`提交至 GitHub 失败 (${response.status}): ${detail}`);
    }

    const resJson = (await response.json()) as {
      commit?: { sha: string; html_url: string };
    };

    return {
      result: {
        success: true,
        message: remote
          ? `已成功与远端增量合并并提交：远端新增 ${stats.addedArticles} 篇文章，本地合并后共 ${stats.totalArticles} 篇。`
          : `已成功在 GitHub 初始创建备份：共包含 ${stats.totalArticles} 篇文章、${stats.totalHighlights} 条高亮。`,
        stats,
        commitSha: resJson.commit?.sha,
        commitUrl: resJson.commit?.html_url,
      },
      mergedBackup,
    };
  }

  /**
   * 执行增量拉取（Pull from GitHub）：
   * 1. 获取远端备份；
   * 2. 与当前本地数据做增量合并（不覆盖本地独有数据）；
   * 3. 返回合并结果供本地写入。
   */
  async pullIncremental(
    config: GithubSyncConfig,
    localData: BackupFile,
  ): Promise<{ result: GithubSyncResult; mergedBackup: BackupFile }> {
    const remote = await this.fetchRemoteFile(config);

    if (!remote || !remote.backup) {
      throw new Error(
        `远端尚未包含有效备份数据（${config.path} 尚未创建或内容为空）。若您是首次使用，请先在有文章的设备上点击“增量提交到 GitHub”完成初次数据写入！`,
      );
    }

    const { merged, stats } = mergeBackupData(localData, remote.backup);

    return {
      result: {
        success: true,
        message: `从 GitHub 增量拉取成功：新增 ${stats.addedArticles} 篇文章、${stats.addedHighlights} 条高亮；本地原有数据已安全保留！`,
        stats,
      },
      mergedBackup: merged,
    };
  }
}
