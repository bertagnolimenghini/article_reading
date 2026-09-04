export type RequiredBrowserCapability =
  | "crypto.randomUUID"
  | "indexedDB"
  | "Intl.Segmenter";

export interface BrowserCapabilityEnvironment {
  crypto?: {
    randomUUID?: unknown;
  };
  indexedDB?: unknown;
  Intl?: {
    Segmenter?: unknown;
  };
}

const CAPABILITY_LABELS: Record<RequiredBrowserCapability, string> = {
  "crypto.randomUUID": "安全的本地 ID 生成",
  indexedDB: "本地数据库（IndexedDB）",
  "Intl.Segmenter": "中英文分词与分句（Intl.Segmenter）",
};

/**
 * 在加载存储和业务模块前检查 MVP 依赖的浏览器原生能力。
 */
export function findMissingBrowserCapabilities(
  environment: BrowserCapabilityEnvironment =
    globalThis as unknown as BrowserCapabilityEnvironment,
): RequiredBrowserCapability[] {
  const missing: RequiredBrowserCapability[] = [];

  if (typeof environment.crypto?.randomUUID !== "function") {
    missing.push("crypto.randomUUID");
  }
  if (environment.indexedDB === undefined) {
    missing.push("indexedDB");
  }
  if (typeof environment.Intl?.Segmenter !== "function") {
    missing.push("Intl.Segmenter");
  }

  return missing;
}

interface UnsupportedBrowserPageProps {
  missingCapabilities: readonly RequiredBrowserCapability[];
}

export function UnsupportedBrowserPage({
  missingCapabilities,
}: UnsupportedBrowserPageProps) {
  return (
    <main className="browser-support-page">
      <section
        aria-labelledby="unsupported-browser-title"
        className="browser-support-card"
        role="alert"
      >
        <p className="eyebrow">运行环境检查</p>
        <h1 id="unsupported-browser-title">当前环境不受支持</h1>
        <p>
          当前运行环境缺少本地阅读、高亮和数据保存所需的能力：
        </p>
        <ul>
          {missingCapabilities.map((capability) => (
            <li key={capability}>{CAPABILITY_LABELS[capability]}</li>
          ))}
        </ul>
        <p>
          Android App 请更新系统 WebView；桌面测试请使用当前稳定版 Chrome 或 Edge。应用不会改用云端服务，也不会上传文章作为降级方案。
        </p>
      </section>
    </main>
  );
}

export function StartupFailurePage() {
  return (
    <main className="browser-support-page">
      <section
        aria-labelledby="startup-failure-title"
        className="browser-support-card"
        role="alert"
      >
        <p className="eyebrow">启动错误</p>
        <h1 id="startup-failure-title">应用启动失败</h1>
        <p>请关闭并重新打开 App；如果问题持续出现，请先保留已有 JSON 备份，再检查应用版本。</p>
      </section>
    </main>
  );
}
