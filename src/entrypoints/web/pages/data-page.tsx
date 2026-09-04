import { useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import {
  Directory,
  Encoding,
  Filesystem,
} from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

import { parseBackupJson } from "../../../integrations/storage";
import type { BackupPreview } from "../../../shared/domain";
import { formatLocalDate } from "../../../shared/format";
import { useStore } from "../store-context";
import styles from "./data.module.css";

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
        <Link className="button button--secondary" to="/articles">
          返回文章库
        </Link>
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
