import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Capacitor } from "@capacitor/core";

import {
  AI_PROVIDER_PRESETS,
  formatExtraHeadersText,
  getAiProviderPreset,
  parseExtraHeadersText,
} from "../../../integrations/security/ai-config-store";
import type { AiProviderId } from "../../../shared/ports/ai-config-store";
import { useStore } from "../store-context";
import styles from "./settings.module.css";

export function SettingsPage() {
  const { apiKeyStore, aiConfigStore, translator } = useStore();
  const isAndroid = Capacitor.isNativePlatform();

  const initialConfig = aiConfigStore.getConfig();
  const [providerId, setProviderId] = useState<AiProviderId>(
    initialConfig.providerId,
  );
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [model, setModel] = useState(initialConfig.model);
  const [extraHeadersText, setExtraHeadersText] = useState(() =>
    formatExtraHeadersText(initialConfig.extraHeaders),
  );
  const [showAdvanced, setShowAdvanced] = useState(
    () =>
      Object.keys(initialConfig.extraHeaders).length > 0 ||
      Boolean(getAiProviderPreset(initialConfig.providerId).suggestExtraHeaders),
  );

  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activePreset = getAiProviderPreset(providerId);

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

  function handleProviderChange(nextId: AiProviderId) {
    setProviderId(nextId);
    setMessage(null);
    setError(null);
    const preset = getAiProviderPreset(nextId);
    if (nextId !== "custom") {
      setBaseUrl(preset.baseUrl);
      setModel(preset.defaultModel);
    }
    if (preset.suggestExtraHeaders) {
      setShowAdvanced(true);
    }
  }

  function handleSaveProviderConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    try {
      const extraHeaders = parseExtraHeadersText(extraHeadersText);
      const saved = aiConfigStore.saveConfig({
        providerId,
        baseUrl,
        model,
        extraHeaders,
      });
      setProviderId(saved.providerId);
      setBaseUrl(saved.baseUrl);
      setModel(saved.model);
      setExtraHeadersText(formatExtraHeadersText(saved.extraHeaders));
      setMessage(
        `已保存 AI 接口配置：${getAiProviderPreset(saved.providerId).name}（模型 ${saved.model}）。`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存接口配置失败。");
    }
  }

  function handleResetProviderConfig() {
    setMessage(null);
    setError(null);
    const defaults = aiConfigStore.resetConfig();
    setProviderId(defaults.providerId);
    setBaseUrl(defaults.baseUrl);
    setModel(defaults.model);
    setExtraHeadersText("");
    setShowAdvanced(false);
    setMessage("已恢复默认 DeepSeek 配置。");
  }

  async function handleTestConnection() {
    if (testing || !translator.testConnection) {
      return;
    }

    setTesting(true);
    setMessage(null);
    setError(null);
    try {
      const extraHeaders = parseExtraHeadersText(extraHeadersText);
      aiConfigStore.saveConfig({
        providerId,
        baseUrl,
        model,
        extraHeaders,
      });
      const result = await translator.testConnection();
      setMessage(
        `连接成功：${result.providerName} / ${result.model}（返回：${result.reply.slice(0, 40)}）。`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "测试连接失败。");
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveKey(event: FormEvent<HTMLFormElement>) {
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
      setMessage("AI API 密钥已安全保存至本机。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存密钥失败。");
    } finally {
      setSaving(false);
    }
  }

  async function handleClearKey() {
    if (!window.confirm("确定删除当前保存的 AI API 密钥吗？")) {
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await apiKeyStore.clearKey();
      setApiKey("");
      const stillConfigured = await apiKeyStore.hasKey();
      setHasKey(stillConfigured);
      setMessage(
        stillConfigured
          ? "已删除浏览器本地保存的密钥（当前仍检测到本机开发环境变量）。"
          : "已删除保存的 AI API 密钥。",
      );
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
          <p>
            默认使用 DeepSeek，也支持自由切换 OpenCode Go、OpenCode Zen、硅基流动、通义千问、智谱、OpenRouter、OpenAI 或任意 OpenAI 兼容接口。
            {isAndroid
              ? "密钥由 Android Keystore 加密保存，不写入安装包或备份。"
              : "PC 端与移动端均在本机保存，密钥不会写入项目文件、构建产物或代码仓库。"}
          </p>
        </div>
      </header>

      {message ? (
        <p className={styles.success} role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="status-message status-message--error" role="alert">
          {error}
        </p>
      ) : null}

      <div className={`panel ${styles.card}`}>
        <div className={styles.statusRow}>
          <div>
            <p className="eyebrow">密钥状态</p>
            <h2>{loading ? "正在检查…" : hasKey ? "已配置" : "未配置"}</h2>
          </div>
          <span className={hasKey ? styles.configured : styles.notConfigured}>
            {hasKey ? `当前：${activePreset.name}` : "AI 功能未启用"}
          </span>
        </div>

        <form className={styles.form} onSubmit={handleSaveKey}>
          <div className="field">
            <label htmlFor="deepseek-api-key">
              {hasKey ? "输入新密钥以替换" : "API 密钥"}
            </label>
            <input
              autoCapitalize="none"
              autoComplete="off"
              className="input"
              disabled={saving}
              id="deepseek-api-key"
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="在此粘贴当前服务商的 API 密钥"
              spellCheck={false}
              type="password"
              value={apiKey}
            />
          </div>
          <div className={styles.actions}>
            <button
              className="button button--primary"
              disabled={saving || !apiKey.trim()}
              type="submit"
            >
              {saving ? "处理中…" : hasKey ? "替换密钥" : "保存密钥"}
            </button>
            {hasKey ? (
              <button
                className="button button--danger"
                disabled={saving}
                onClick={handleClearKey}
                type="button"
              >
                删除密钥
              </button>
            ) : null}
          </div>
        </form>

        <hr className={styles.divider} />

        <form
          aria-label="AI 服务商与模型配置"
          className={styles.form}
          onSubmit={handleSaveProviderConfig}
        >
          <div className={styles.sectionHeader}>
            <p className="eyebrow">接口与模型（OpenAI 兼容）</p>
            <h3>自定义 AI 服务商</h3>
          </div>

          <div className="field">
            <label htmlFor="ai-provider">AI 服务商预设</label>
            <select
              className="select"
              id="ai-provider"
              onChange={(event) =>
                handleProviderChange(event.target.value as AiProviderId)
              }
              value={providerId}
            >
              {AI_PROVIDER_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            {activePreset.note ? (
              <p className={styles.fieldHint}>{activePreset.note}</p>
            ) : null}
          </div>

          <div className={styles.twoCol}>
            <div className="field">
              <label htmlFor="ai-base-url">接口地址（Base URL）</label>
              <input
                autoCapitalize="none"
                autoComplete="off"
                className="input"
                id="ai-base-url"
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder="https://api.deepseek.com"
                spellCheck={false}
                type="url"
                value={baseUrl}
              />
            </div>

            <div className="field">
              <label htmlFor="ai-model">模型名称（Model ID）</label>
              <input
                autoCapitalize="none"
                autoComplete="off"
                className="input"
                id="ai-model"
                list="ai-suggested-models"
                onChange={(event) => setModel(event.target.value)}
                placeholder="deepseek-v4-flash"
                spellCheck={false}
                type="text"
                value={model}
              />
              <datalist id="ai-suggested-models">
                {activePreset.suggestedModels.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
          </div>

          <div className={styles.advancedBlock}>
            <button
              className={styles.linkToggle}
              onClick={() => setShowAdvanced((current) => !current)}
              type="button"
            >
              {showAdvanced
                ? "收起自定义请求头 ▲"
                : "高级选项：自定义请求头（如 x-opencode-session）▼"}
            </button>
            {showAdvanced ? (
              <div className="field">
                <label htmlFor="ai-extra-headers">
                  自定义请求头（可选，每行一条 `名称: 值`）
                </label>
                <textarea
                  autoCapitalize="none"
                  autoComplete="off"
                  className={`input ${styles.textarea}`}
                  id="ai-extra-headers"
                  onChange={(event) => setExtraHeadersText(event.target.value)}
                  placeholder={"x-opencode-session: my-session-id"}
                  rows={2}
                  spellCheck={false}
                  value={extraHeadersText}
                />
                <p className={styles.fieldHint}>
                  仅保存在本机，不写入项目文件或 JSON 备份；不允许覆盖 Authorization 等系统头。
                </p>
              </div>
            ) : null}
          </div>

          <div className={styles.actions}>
            <button className="button button--primary" type="submit">
              保存接口配置
            </button>
            <button
              className="button button--secondary"
              disabled={testing || !hasKey}
              onClick={() => {
                void handleTestConnection();
              }}
              type="button"
            >
              {testing ? "正在测试…" : "测试连接"}
            </button>
            <button
              className="button button--ghost"
              onClick={handleResetProviderConfig}
              type="button"
            >
              恢复默认 DeepSeek
            </button>
          </div>
        </form>
      </div>

      <aside className={styles.notice}>
        <strong>安全与隐私说明</strong>
        <p>
          {isAndroid
            ? "Android App 使用 Android Keystore 加密保存密钥，密钥不会进入文章 JSON 备份、GitHub 同步数据或 APK，也不会重新显示在页面上。卸载 App 或清除应用数据后需要重新填写。"
            : "PC 端将密钥和接口配置保存在当前浏览器的本地存储中，不写入项目代码或任何会被提交到 GitHub 的文件，也不会进入 JSON 备份或构建产物。更换浏览器或清除站点数据后需重新填写。"}
        </p>
        <p>
          只有主动点击“AI 翻译”、批量收录生词、启用视频文稿 AI 校对或点击“测试连接”时，对应文字才会发送到你当前配置的 AI 接口。
        </p>
      </aside>

      <div className={`panel ${styles.syncCard}`}>
        <h2>数据备份与 GitHub 同步</h2>
        <p>
          导出离线 JSON 备份文件，或通过你自己的 GitHub 私有仓库进行双向增量同步，支持 PC 与移动端多端使用。
        </p>
        <div className={styles.syncCardAction}>
          <Link className="button button--secondary" to="/data">
            进入数据备份与同步页面 →
          </Link>
        </div>
      </div>
    </section>
  );
}
