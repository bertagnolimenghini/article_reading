import { useEffect, useState, type FormEvent } from "react";

import { useStore } from "../store-context";
import styles from "./settings.module.css";

export function SettingsPage() {
  const { apiKeyStore } = useStore();
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void apiKeyStore
      .hasKey()
      .then((configured) => {
        if (active) {
          setHasKey(configured);
        }
      })
      .catch(() => {
        if (active) {
          setError("无法读取密钥配置状态。");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [apiKeyStore]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await apiKeyStore.setKey(apiKey);
      setApiKey("");
      setHasKey(true);
      setMessage("DeepSeek API 密钥已安全保存。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存密钥失败。");
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!window.confirm("确定删除当前保存的 DeepSeek API 密钥吗？")) {
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await apiKeyStore.clearKey();
      setApiKey("");
      setHasKey(false);
      setMessage("已删除保存的 DeepSeek API 密钥。");
    } catch {
      setError("删除密钥失败。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <header className="page-heading">
        <div>
          <p className="eyebrow">设置</p>
          <h1>AI 翻译密钥</h1>
          <p>密钥不再随 APK 打包。你需要在每台手机上单独填写自己的 DeepSeek API 密钥。</p>
        </div>
      </header>

      {message ? <p className={styles.success} role="status">{message}</p> : null}
      {error ? <p className="status-message status-message--error" role="alert">{error}</p> : null}

      <div className={`panel ${styles.card}`}>
        <div className={styles.statusRow}>
          <div>
            <p className="eyebrow">当前状态</p>
            <h2>{loading ? "正在检查…" : hasKey ? "已配置" : "未配置"}</h2>
          </div>
          <span className={hasKey ? styles.configured : styles.notConfigured}>
            {hasKey ? "可使用 AI 翻译" : "AI 翻译不可用"}
          </span>
        </div>

        <form className={styles.form} onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="deepseek-api-key">
              {hasKey ? "输入新密钥以替换" : "DeepSeek API 密钥"}
            </label>
            <input
              autoCapitalize="none"
              autoComplete="off"
              className="input"
              disabled={saving}
              id="deepseek-api-key"
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="在此粘贴密钥"
              spellCheck={false}
              type="password"
              value={apiKey}
            />
          </div>
          <div className={styles.actions}>
            <button className="button button--primary" disabled={saving || !apiKey.trim()} type="submit">
              {saving ? "处理中…" : hasKey ? "替换密钥" : "保存密钥"}
            </button>
            {hasKey ? (
              <button className="button button--danger" disabled={saving} onClick={handleClear} type="button">
                删除密钥
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <aside className={styles.notice}>
        <strong>安全与隐私说明</strong>
        <p>Android App 使用 Android Keystore 加密保存密钥，密钥不会进入文章 JSON 备份，也不会重新显示在页面上。卸载 App 或清除应用数据后需要重新填写。</p>
        <p>只有你主动点击“AI 翻译”时，划线文字、前文和后文才会发送给 DeepSeek。网页开发模式只在当前页面内存中临时保存密钥，刷新后清除。</p>
      </aside>
    </section>
  );
}
