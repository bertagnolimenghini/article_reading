import { Capacitor, CapacitorHttp } from "@capacitor/core";

import type { PageFetcher, PageFetchOptions } from "../../shared/ports/page-fetcher";

/**
 * 网页端只能通过本机 Vite 开发/预览服务器的固定白名单代理访问已支持网站，
 * 避免浏览器跨域限制，同时不形成可访问任意地址的开放代理。
 * 代理路由与 `vite.config.ts` 中的 `transcriptProxy` 保持一致。
 */
export const WEB_PROXY_ROUTES: Readonly<Record<string, string>> = {
  "www.ted.com": "/__proxy/ted",
  "www.youtube.com": "/__proxy/youtube",
  "player.vimeo.com": "/__proxy/vimeo-player",
  "captions.vimeo.com": "/__proxy/vimeo-captions",
};

const MAX_RESPONSE_CHARACTERS = 8_000_000;
const DEFAULT_ACCEPT = "text/html,application/xhtml+xml,application/xml,text/vtt,application/json;q=0.9,*/*;q=0.8";

function parseAllowedUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error("视频链接格式不正确。");
  }

  if (url.protocol !== "https:" || !(url.hostname in WEB_PROXY_ROUTES)) {
    throw new Error("暂不支持访问该网站。");
  }

  return url;
}

/** 把白名单网站地址转换为本机代理路径。 */
export function toWebProxyPath(input: string): string {
  const url = parseAllowedUrl(input);
  const prefix = WEB_PROXY_ROUTES[url.hostname];
  return `${prefix}${url.pathname}${url.search}`;
}

function assertTextResponse(data: unknown): string {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (typeof data === "object" && data !== null) {
    text = JSON.stringify(data);
  } else {
    throw new Error("网站返回的内容为空或格式不正确。");
  }

  if (text.length === 0) {
    throw new Error("网站返回的内容为空或格式不正确。");
  }
  if (text.length > MAX_RESPONSE_CHARACTERS) {
    throw new Error("网站返回的内容过大，无法处理。");
  }
  return text;
}

function describeStatus(status: number): string {
  if (status === 404) {
    return "网站返回 404：请确认链接正确；网页端需要通过本机开发或预览服务器使用。";
  }
  if (status === 429) {
    return "网站暂时限制了访问频率（429），请稍后再试。";
  }
  return `网站返回状态码 ${status}。`;
}

function prepareNativeBody(
  body: string | undefined,
  headers: Record<string, string>,
): unknown {
  if (body === undefined) {
    return undefined;
  }
  const contentType = Object.entries(headers).find(
    ([key]) => key.toLowerCase() === "content-type",
  )?.[1];
  if (contentType?.toLowerCase().includes("application/json")) {
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
  return body;
}

/**
 * 读取白名单网站的公开页面或字幕文本。
 *
 * - Android App：使用 Capacitor 原生 HTTP，不受浏览器跨域限制；
 * - 电脑网页：通过 Vite 固定白名单代理访问。
 */
export class HttpPageFetcher implements PageFetcher {
  async fetchText(input: string, options?: PageFetchOptions): Promise<string> {
    const url = parseAllowedUrl(input);
    const method = options?.method ?? "GET";
    const headers: Record<string, string> = {
      Accept: DEFAULT_ACCEPT,
      ...(options?.headers ?? {}),
    };

    if (Capacitor.isNativePlatform()) {
      const response =
        method === "POST"
          ? await CapacitorHttp.post({
              url: url.toString(),
              headers,
              data: prepareNativeBody(options?.body, headers),
              responseType: "text",
              connectTimeout: 20_000,
              readTimeout: 30_000,
            })
          : await CapacitorHttp.get({
              url: url.toString(),
              headers,
              responseType: "text",
              connectTimeout: 20_000,
              readTimeout: 30_000,
            });

      if (response.url) {
        const finalHost = new URL(response.url).hostname;
        if (!(finalHost in WEB_PROXY_ROUTES)) {
          throw new Error("网站跳转到了不受支持的地址，已停止读取。");
        }
      }
      if (response.status < 200 || response.status >= 300) {
        throw new Error(describeStatus(response.status));
      }
      return assertTextResponse(response.data);
    }

    let response: Response;
    try {
      const init: RequestInit = {
        method,
        credentials: "omit",
        headers,
      };
      if (options?.body !== undefined && method === "POST") {
        init.body = options.body;
      }
      response = await fetch(toWebProxyPath(url.toString()), init);
    } catch {
      throw new Error("无法连接视频网站，请检查网络或确认本机开发服务器正在运行。");
    }

    if (!response.ok) {
      throw new Error(describeStatus(response.status));
    }

    return assertTextResponse(await response.text());
  }
}

export const httpPageFetcher = new HttpPageFetcher();
