import react from "@vitejs/plugin-react";
import { loadEnv, type ProxyOptions } from "vite";
import { configDefaults, defineConfig } from "vitest/config";

/**
 * 视频文稿抓取的固定白名单代理：仅转发到已支持网站（TED / YouTube / Vimeo），
 * 不接受任意目标地址，且移除浏览器 cookie/referer/origin。
 * 仅用于电脑端开发与预览；Android App 使用 Capacitor 原生 HTTP。
 * 路由需与 src/integrations/http/page-fetcher.ts 中的 WEB_PROXY_ROUTES 一致。
 */
function createSanitizedProxy(
  prefix: string,
  target: string,
  extraHeaders?: Record<string, string>,
): ProxyOptions {
  const prefixPattern = new RegExp(`^${prefix}`, "u");
  return {
    target,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(prefixPattern, ""),
    configure: (proxy) => {
      proxy.on("proxyReq", (request) => {
        request.removeHeader("cookie");
        request.removeHeader("referer");
        request.removeHeader("origin");
        if (extraHeaders) {
          for (const [key, value] of Object.entries(extraHeaders)) {
            request.setHeader(key, value);
          }
        }
      });
    },
  };
}

const transcriptProxy: Record<string, ProxyOptions> = {
  "/__proxy/ted": createSanitizedProxy("/__proxy/ted", "https://www.ted.com"),
  "/__proxy/youtube": createSanitizedProxy(
    "/__proxy/youtube",
    "https://www.youtube.com",
  ),
  "/__proxy/vimeo-player": createSanitizedProxy(
    "/__proxy/vimeo-player",
    "https://player.vimeo.com",
  ),
  "/__proxy/vimeo-captions": createSanitizedProxy(
    "/__proxy/vimeo-captions",
    "https://captions.vimeo.com",
  ),
  "/__proxy/opencode": createSanitizedProxy(
    "/__proxy/opencode",
    "https://opencode.ai",
    { "user-agent": "article-reading/1.1" },
  ),
};

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, ".", "");
  // 仅允许本地开发服务器（pnpm dev）读取可选环境变量；
  // 生产构建（Web/Android）一律注入空值，防止任何密钥进入 dist 或 APK。
  const desktopApiKey =
    command === "serve" && mode !== "android"
      ? (
          env.ARTICLE_READING_DEEPSEEK_API_KEY
          || env.VITE_DEEPSEEK_API_KEY
          || ""
        ).trim()
      : "";

  return {
    ...(mode === "test"
      ? {}
      : {
          define: {
            __ARTICLE_READING_DESKTOP_DEEPSEEK_API_KEY__: JSON.stringify(
              desktopApiKey,
            ),
          },
        }),
    envPrefix: "ARTICLE_READING_PUBLIC_",
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      port: 4173,
      proxy: transcriptProxy,
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
      proxy: transcriptProxy,
    },
    test: {
      environment: "jsdom",
      exclude: [...configDefaults.exclude, "tests/end-to-end/**"],
      globals: true,
      setupFiles: ["./tests/setup.ts"],
      restoreMocks: true,
      clearMocks: true,
      coverage: {
        reporter: ["text", "html"],
      },
    },
  };
});
