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
    () => Object.keys(initialConfig.extraHeaders).length > 0,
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

  async function persistCurrentSettings(): Promise<{
    savedConfig: ReturnType<typeof aiConfigStore.saveConfig>;
    savedKey: boolean;
  }> {
    const extraHeaders = parseExtraHeadersText(extraHeadersText);
    const savedConfig = aiConfigStore.saveConfig({
      providerId,
      baseUrl,
      model,
      extraHeaders,
    });
    setProviderId(savedConfig.providerId);
    setBaseUrl(savedConfig.baseUrl);
    setModel(savedConfig.model);
    setExtraHeadersText(formatExtraHeadersText(savedConfig.extraHeaders));

    const trimmedKey = apiKey.trim();
    if (trimmedKey) {
      await apiKeyStore.setKey(trimmedKey);
      setApiKey("");
      setHasKey(true);
      return { savedConfig, savedKey: true };
    }

    return { savedConfig, savedKey: false };
  }

  async function handleSaveAll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const { savedConfig, savedKey } = await persistCurrentSettings();
      const presetName = getAiProviderPreset(savedConfig.providerId).name;
      setMessage(
        savedKey
          ? `密钥与接口已安全保存至本机（${presetName} / ${savedConfig.model}）。`
          : `已保存接口配置（${presetName} / ${savedConfig.model}）。`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存配置失败。");
    } finally {
      setSaving(false);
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
      await persistCurrentSettings();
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
          ? "已删除本地保存的密钥（当前仍检测到开发环境变量）。"
          : "已删除保存的 AI API 密钥。",
      );
    } catch {
      setError("删除密钥失败。");
    } finally {
      setSaving(false);
    }
  }

  const primaryButtonLabel = saving
    ? "保存中…"
    : apiKey.trim()
      ? hasKey
        ? "替换密钥"
        : "保存密钥"
      : hasKey
        ? "保存配置"
        : "保存密钥";

  return (
    <section className={styles.page}>
      <header className="page-heading">
        <div>
          <h1>AI 翻译密钥</h1>
          <p>
            {isAndroid
              ? "密钥由 Android Keystore 加密保存于本机。"
              : "密钥与接口配置仅保存在本机浏览器，不写入项目或备份。"}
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
          <h2>{loading ? "正在检查…" : hasKey ? "已配置" : "未配置"}</h2>
          <span className={hasKey ? styles.configured : styles.notConfigured}>
            {hasKey ? activePreset.name : "未启用 AI"}
          </span>
        </div>

        <form
          aria-label="AI 服务商与密钥配置"
          className={styles.form}
          onSubmit={(event) => {
            void handleSaveAll(event);
          }}
        >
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

          <div className="field">
            <label htmlFor="deepseek-api-key">
              {hasKey ? "输入新密钥以替换" : "API 密钥"}
            </label>
            <input
              autoCapitalize="none"
              autoComplete="off"
              className="input"
              disabled={saving || testing}
              id="deepseek-api-key"
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={hasKey ? "留空则保留现有密钥" : "粘贴当前服务商的 API Key"}
              spellCheck={false}
              type="password"
              value={apiKey}
            />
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
              {showAdvanced ? "收起自定义请求头 ▲" : "高级：自定义请求头 ▼"}
            </button>
            {showAdvanced ? (
              <div className="field">
                <label htmlFor="ai-extra-headers">自定义请求头（可选）</label>
                <textarea
                  autoCapitalize="none"
                  autoComplete="off"
                  className={`input ${styles.textarea}`}
                  id="ai-extra-headers"
                  onChange={(event) => setExtraHeadersText(event.target.value)}
                  placeholder={"每行一条，格式：Header-Name: value"}
                  rows={2}
                  spellCheck={false}
                  value={extraHeadersText}
                />
              </div>
            ) : null}
          </div>

          <div className={styles.actions}>
            <button
              className="button button--primary"
              disabled={saving || testing || (!hasKey && !apiKey.trim())}
              type="submit"
            >
              {primaryButtonLabel}
            </button>
            <button
              className="button button--secondary"
              disabled={testing || saving || (!hasKey && !apiKey.trim())}
              onClick={() => {
                void handleTestConnection();
              }}
              type="button"
            >
              {testing ? "正在测试…" : "测试连接"}
            </button>
            {hasKey ? (
              <button
                className="button button--danger"
                disabled={saving || testing}
                onClick={handleClearKey}
                type="button"
              >
                删除密钥
              </button>
            ) : null}
            <button
              className="button button--ghost"
              disabled={saving || testing}
              onClick={handleResetProviderConfig}
              type="button"
            >
              恢复默认 DeepSeek
            </button>
          </div>
        </form>
      </div>

      <div className={styles.footerLink}>
        <Link className="button button--ghost" to="/data">
          数据备份与 GitHub 同步 →
        </Link>
      </div>
    </section>
  );
}
