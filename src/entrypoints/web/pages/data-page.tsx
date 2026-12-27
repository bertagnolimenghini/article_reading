import { useState, type ChangeEvent } from "react";
import { Capacitor } from "@capacitor/core";
import {
  Directory,
  Encoding,
  Filesystem,
} from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

import { parseBackupJson } from "../../../integrations/storage";
import {
  GithubSyncService,
  parseGithubRepoAddress,
  type GithubSyncConfig,
} from "../../../integrations/github";
import type { BackupPreview } from "../../../shared/domain";
import { formatLocalDate } from "../../../shared/format";
import { useStore } from "../store-context";
import styles from "./data.module.css";

const githubSyncService = new GithubSyncService();

async function downloadJson(filename: string, value: unknown) {
  const serialized = JSON.stringify(value, null, 2);

  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      data: serialized,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      path: `backups/${filename}`,
      recursive: true,
    });
    await Share.share({
      dialogTitle: "保存或分享备份",
      text: "Article Reading 完整数据备份",
      title: filename,
      url: saved.uri,
    });
    return;
  }

  const blob = new Blob([serialized], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DataPage() {
  const { store, refresh } = useStore();
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [filename, setFilename] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [githubConfig, setGithubConfig] = useState<GithubSyncConfig>(() =>
    GithubSyncService.loadConfig(),
  );
  const [repoAddressInput, setRepoAddressInput] = useState(() => {
    const saved = GithubSyncService.loadConfig();
    return saved.owner && saved.repo
      ? `https://github.com/${saved.owner}/${saved.repo}`
      : "";
  });
  const [showConfig, setShowConfig] = useState(() => {
    const saved = GithubSyncService.loadConfig();
    return !saved.owner.trim() || !saved.repo.trim() || !saved.token.trim();
  });
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  function handleConfigChange(field: keyof GithubSyncConfig, value: string) {
    const updated = { ...githubConfig, [field]: value };
    setGithubConfig(updated);
    GithubSyncService.saveConfig(updated);
    if (field === "owner" || field === "repo") {
      const nextOwner = updated.owner.trim();
      const nextRepo = updated.repo.trim();
      setRepoAddressInput(
        nextOwner && nextRepo ? `https://github.com/${nextOwner}/${nextRepo}` : "",
      );
    }
  }

  function handleRepoAddressChange(value: string) {
    setRepoAddressInput(value);
    const parsed = parseGithubRepoAddress(value);
    if (!parsed) {
      if (!value.trim()) {
        const updated = { ...githubConfig, owner: "", repo: "" };
        setGithubConfig(updated);
        GithubSyncService.saveConfig(updated);
      }
      return;
    }

    const updated: GithubSyncConfig = {
      ...githubConfig,
      owner: parsed.owner,
      repo: parsed.repo,
      branch: parsed.branch || githubConfig.branch,
    };
    setGithubConfig(updated);
    GithubSyncService.saveConfig(updated);
    setSyncError(null);
  }

  function handleClearGithubConfig() {
    if (!window.confirm("确定清除本机保存的 GitHub 仓库地址与 Token 吗？")) {
      return;
    }
    const cleared = GithubSyncService.clearConfig();
    setGithubConfig(cleared);
    setRepoAddressInput("");
    setShowConfig(true);
    setSyncError(null);
    setSyncMessage("已清除本机保存的 GitHub 同步配置。");
  }

  async function handlePushGithub() {
    if (
      !githubConfig.token.trim() ||
      !githubConfig.owner.trim() ||
      !githubConfig.repo.trim()
    ) {
      setSyncError("请先在下方填写你的 GitHub 账户名、私有仓库名和 Personal Access Token (PAT)");
      setShowConfig(true);
      return;
    }

    setSyncBusy(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const localData = await store.exportData();
      const { result, mergedBackup } = await githubSyncService.pushIncremental(
        githubConfig,
        localData,
      );
      await store.mergeImportData(mergedBackup);
      refresh();
      setSyncMessage(result.message);
    } catch (caught) {
      setSyncError(
        caught instanceof Error ? caught.message : "提交到 GitHub 失败。",
      );
    } finally {
      setSyncBusy(false);
    }
  }

  async function handlePullGithub() {
    if (
      !githubConfig.token.trim() ||
      !githubConfig.owner.trim() ||
      !githubConfig.repo.trim()
    ) {
      setSyncError("请先在下方填写你的 GitHub 账户名、私有仓库名和 Personal Access Token (PAT)");
      setShowConfig(true);
      return;
    }

    setSyncBusy(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const localData = await store.exportData();
      const { result, mergedBackup } = await githubSyncService.pullIncremental(
        githubConfig,
        localData,
      );
      await store.mergeImportData(mergedBackup);
      refresh();
      setSyncMessage(result.message);
    } catch (caught) {
      setSyncError(
        caught instanceof Error ? caught.message : "从 GitHub 拉取失败。",
      );
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleExport() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const backup = await store.exportData();
      const date = backup.exportedAt.slice(0, 10);
      await downloadJson(`article-reading-backup-${date}.json`, backup);
      setMessage(
        `已导出 ${backup.articles.length} 篇文章、${backup.highlights.length} 条高亮和 ${backup.settings.length} 项设置。`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "导出数据失败。");
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setMessage(null);
    setError(null);

    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      setPreview(parseBackupJson(text));
      setFilename(file.name);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "无法读取这个备份文件。",
      );
    } finally {
      event.target.value = "";
    }
  }

  async function handleRestore() {
    if (!preview) {
      return;
    }

    const confirmed = window.confirm(
      `恢复“${filename}”会整体替换当前本地数据。\n\n备份包含 ${preview.articleCount} 篇文章、${preview.highlightCount} 条高亮和 ${preview.settingCount} 项设置。是否继续？`,
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await store.importData(preview.backup);
      refresh();
      setMessage(
        `恢复完成：${preview.articleCount} 篇文章、${preview.highlightCount} 条高亮和 ${preview.settingCount} 项设置。`,
      );
      setPreview(null);
      setFilename("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "恢复失败，原有数据没有被替换。",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <header className="page-heading">
        <div>
          <p className="eyebrow">本地数据</p>
          <h1>数据备份</h1>
          <p>
            文章、高亮和批注保存在本 App。关闭或重启后仍可读取；卸载或清除应用数据前请先导出 JSON。
          </p>
        </div>
      </header>

      {message ? (
        <p className={styles.successMessage} role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="status-message status-message--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.dataGrid}>
        <article className={`${styles.dataCard} panel`}>
          <span className={styles.step}>01</span>
          <div>
            <p className="eyebrow">导出</p>
            <h2>导出完整备份</h2>
            <p>
              下载一个带版本号的 JSON 文件，包含文章、全部高亮和应用设置，不包含日志或环境信息。
            </p>
          </div>
          <button
            className="button button--primary"
            disabled={busy}
            onClick={() => {
              void handleExport();
            }}
            type="button"
          >
            {busy ? "正在处理…" : "下载 JSON 备份"}
          </button>
        </article>

        <article className={`${styles.dataCard} panel`}>
          <span className={styles.step}>02</span>
          <div>
            <p className="eyebrow">恢复</p>
            <h2>校验并恢复备份</h2>
            <p>
              文件会先在内存中完整校验。只有你确认后，才会在一个事务中整体替换当前数据。
            </p>
          </div>
          <label className={`${styles.fileButton} button button--secondary`}>
            选择 JSON 文件
            <input
              accept="application/json,.json"
              disabled={busy}
              onChange={(event) => {
                void handleFile(event);
              }}
              type="file"
            />
          </label>
        </article>
      </div>

      <section className={`${styles.githubSection} panel`}>
        <div className={styles.githubHeader}>
          <div>
            <p className="eyebrow">云端同步 · 增量合并</p>
            <h2>提交到 GitHub 仓库</h2>
            <p className={styles.githubDesc}>
              双向增量更新：向 GitHub 提交或从 GitHub 拉取时，智能合并两端数据，不覆盖本地或远端独有内容。强烈建议同步到你自己的私有（Private）仓库，切勿提交到公开代码仓库。
            </p>
          </div>
          <button
            className={styles.configToggle}
            onClick={() => setShowConfig((prev) => !prev)}
            type="button"
          >
            {showConfig ? "收起配置 ▲" : "配置仓库与 Token ▼"}
          </button>
        </div>

        {syncMessage ? (
          <p className={styles.successMessage} role="status">
            {syncMessage}
          </p>
        ) : null}
        {syncError ? (
          <p className="status-message status-message--error" role="alert">
            {syncError}
          </p>
        ) : null}

        {showConfig ? (
          <div className={styles.githubConfigGrid}>
            <div className={styles.tokenInputWrap}>
              <label htmlFor="github-repo-url">
                GitHub 仓库地址（直接粘贴你的私有仓库链接或 `用户名/仓库名`）
              </label>
              <input
                autoCapitalize="none"
                autoComplete="off"
                className="input"
                id="github-repo-url"
                onChange={(e) => handleRepoAddressChange(e.target.value)}
                placeholder="https://github.com/你的用户名/my-reading-data 或 用户名/仓库名"
                spellCheck={false}
                type="text"
                value={repoAddressInput}
              />
            </div>
            <div className={styles.tokenInputWrap}>
              <label htmlFor="github-token">
                GitHub Personal Access Token (PAT，需包含目标仓库 Contents 读写权限)
              </label>
              <input
                autoCapitalize="none"
                autoComplete="off"
                className="input"
                id="github-token"
                onChange={(e) => handleConfigChange("token", e.target.value)}
                placeholder="ghp_xxx 或 github_pat_xxx（仅保存于当前设备本地）"
                spellCheck={false}
                type="password"
                value={githubConfig.token}
              />
            </div>
            <div>
              <label htmlFor="github-owner">GitHub 账户名 (Owner)</label>
              <input
                className="input"
                id="github-owner"
                onChange={(e) => handleConfigChange("owner", e.target.value)}
                placeholder="自动识别或手动填写"
                value={githubConfig.owner}
              />
            </div>
            <div>
              <label htmlFor="github-repo">私有数据仓库名 (Repository)</label>
              <input
                className="input"
                id="github-repo"
                onChange={(e) => handleConfigChange("repo", e.target.value)}
                placeholder="如 my-reading-data（建议私有仓库）"
                value={githubConfig.repo}
              />
            </div>
            <div>
              <label htmlFor="github-branch">分支 (Branch)</label>
              <input
                className="input"
                id="github-branch"
                onChange={(e) => handleConfigChange("branch", e.target.value)}
                placeholder="main"
                value={githubConfig.branch}
              />
            </div>
            <div>
              <label htmlFor="github-path">数据存储路径 (Path)</label>
              <input
                className="input"
                id="github-path"
                onChange={(e) => handleConfigChange("path", e.target.value)}
                placeholder="data/article-reading-sync.json"
                value={githubConfig.path}
              />
            </div>
            <p className={`${styles.tokenInputWrap} ${styles.githubGuide}`}>
              首次使用：在 GitHub 新建一个 <strong>Private（私有）仓库</strong> → 生成带 <code>Contents: Read and write</code>（或 Classic <code>repo</code>）权限的 PAT → 粘贴仓库地址和 Token 到上方即可在 PC 与手机间双向增量同步。所有配置仅存于本机。
            </p>
          </div>
        ) : (
          <p className={styles.githubTargetSummary}>
            {githubConfig.owner.trim() && githubConfig.repo.trim() ? (
              <>
                当前目标：
                <strong>
                  {githubConfig.owner}/{githubConfig.repo}
                </strong>
                （分支：{githubConfig.branch}，路径：{githubConfig.path}）
              </>
            ) : (
              "尚未配置目标仓库（请点击右侧展开配置并指向你的私有仓库）"
            )}
            {!githubConfig.token.trim()
              ? " · 尚未配置 Token"
              : " · Token 已配置"}
          </p>
        )}

        <div className={styles.githubActions}>
          <button
            className="button button--primary"
            disabled={syncBusy}
            onClick={() => void handlePushGithub()}
            type="button"
          >
            {syncBusy ? "正在同步…" : "增量提交到 GitHub"}
          </button>
          <button
            className="button button--secondary"
            disabled={syncBusy}
            onClick={() => void handlePullGithub()}
            type="button"
          >
            {syncBusy ? "正在同步…" : "从 GitHub 增量拉取"}
          </button>
          {(githubConfig.owner || githubConfig.repo || githubConfig.token) ? (
            <button
              className="button button--ghost"
              disabled={syncBusy}
              onClick={handleClearGithubConfig}
              type="button"
            >
              清除本地同步配置
            </button>
          ) : null}
        </div>
      </section>

      {preview ? (
        <section
          aria-labelledby="backup-preview-title"
          className={`${styles.preview} panel`}
        >
          <div>
            <p className="eyebrow">已校验备份</p>
            <h2 id="backup-preview-title">备份已通过校验</h2>
            <p>{filename}</p>
          </div>
          <dl>
            <div>
              <dt>导出日期</dt>
              <dd>{formatLocalDate(preview.exportedAt)}</dd>
            </div>
            <div>
              <dt>文章</dt>
              <dd>{preview.articleCount} 篇</dd>
            </div>
            <div>
              <dt>高亮</dt>
              <dd>{preview.highlightCount} 条</dd>
            </div>
            <div>
              <dt>设置</dt>
              <dd>{preview.settingCount} 项</dd>
            </div>
          </dl>
          <div className={styles.restoreWarning}>
            <strong>整体替换</strong>
            <span>当前浏览器中的文章、高亮和设置会被此备份替换。</span>
          </div>
          <button
            className="button button--primary"
            disabled={busy}
            onClick={() => {
              void handleRestore();
            }}
            type="button"
          >
            {busy ? "正在恢复…" : "确认恢复此备份"}
          </button>
        </section>
      ) : null}

      <aside className={styles.localNote}>
        <strong>本地数据说明</strong>
        <p>
          App 内的 IndexedDB 是数据来源。卸载 App、清除应用数据或更换手机都会移除数据，请保留最近的导出文件。只有主动使用 AI 翻译时，所选文字及其上下文才会发送到已配置的翻译服务。
        </p>
      </aside>
    </section>
  );
}
