export interface PageFetchOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
}

/**
 * 读取公开网页或字幕接口文本的端口。
 *
 * 领域模块只依赖该接口；具体实现负责处理浏览器跨域代理或 Android 原生请求。
 * 返回内容一律视为不可信输入，调用方必须完整校验后再使用。
 */
export interface PageFetcher {
  fetchText(url: string, options?: PageFetchOptions): Promise<string>;
}
