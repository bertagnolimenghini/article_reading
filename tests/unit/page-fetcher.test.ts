import { beforeEach, describe, expect, it, vi } from "vitest";

const capacitorMocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: capacitorMocks.isNativePlatform,
  },
  CapacitorHttp: {
    get: capacitorMocks.get,
    post: capacitorMocks.post,
  },
}));

import {
  HttpPageFetcher,
  toWebProxyPath,
} from "../../src/integrations/http/page-fetcher";
import { TED_URL } from "../fixtures/ted-page";

describe("HttpPageFetcher", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    capacitorMocks.isNativePlatform.mockReset();
    capacitorMocks.get.mockReset();
    capacitorMocks.post.mockReset();
    capacitorMocks.isNativePlatform.mockReturnValue(false);
  });

  it("converts allowlisted TED, YouTube, and Vimeo URLs to local Vite proxy paths", () => {
    expect(toWebProxyPath(TED_URL)).toBe(
      "/__proxy/ted/talks/jennifer_hu_can_ai_show_us_how_language_works_nov_2026",
    );
    expect(
      toWebProxyPath("https://www.youtube.com/youtubei/v1/player"),
    ).toBe("/__proxy/youtube/youtubei/v1/player");
    expect(
      toWebProxyPath("https://player.vimeo.com/video/76979871/config"),
    ).toBe("/__proxy/vimeo-player/video/76979871/config");
    expect(
      toWebProxyPath("https://captions.vimeo.com/captions/140662.vtt?sig=1"),
    ).toBe("/__proxy/vimeo-captions/captions/140662.vtt?sig=1");
  });

  it("rejects non-allowlisted hosts and non-https URLs", async () => {
    const fetcher = new HttpPageFetcher();
    await expect(
      fetcher.fetchText("https://evil.example/talks/demo"),
    ).rejects.toThrowError("暂不支持访问该网站。");
    await expect(
      fetcher.fetchText("http://www.ted.com/talks/demo"),
    ).rejects.toThrowError("暂不支持访问该网站。");
    await expect(fetcher.fetchText("not-a-url")).rejects.toThrowError(
      "视频链接格式不正确。",
    );
  });

  it("fetches via web proxy without credentials and reports HTTP errors clearly", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => "<html>ok</html>",
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => "",
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => "",
      });
    vi.stubGlobal("fetch", fetchMock);

    const fetcher = new HttpPageFetcher();
    await expect(fetcher.fetchText(TED_URL)).resolves.toBe("<html>ok</html>");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/__proxy/ted/talks/jennifer_hu_can_ai_show_us_how_language_works_nov_2026",
      expect.objectContaining({ credentials: "omit" }),
    );

    await expect(fetcher.fetchText(TED_URL)).rejects.toThrowError("404");
    await expect(fetcher.fetchText(TED_URL)).rejects.toThrowError("429");
  });

  it("uses CapacitorHttp on Android and blocks cross-host redirects", async () => {
    capacitorMocks.isNativePlatform.mockReturnValue(true);
    capacitorMocks.get
      .mockResolvedValueOnce({
        status: 200,
        url: TED_URL,
        data: "<html>native-ok</html>",
        headers: {},
      })
      .mockResolvedValueOnce({
        status: 200,
        url: "https://evil.example/redirected",
        data: "<html>evil</html>",
        headers: {},
      });

    const fetcher = new HttpPageFetcher();
    await expect(fetcher.fetchText(TED_URL)).resolves.toBe(
      "<html>native-ok</html>",
    );
    await expect(fetcher.fetchText(TED_URL)).rejects.toThrowError(
      "不受支持的地址",
    );
  });

  it("supports POST JSON requests on both web proxy and Android CapacitorHttp", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '{"ok":true}',
    });
    vi.stubGlobal("fetch", fetchMock);

    const fetcher = new HttpPageFetcher();
    const res = await fetcher.fetchText(
      "https://www.youtube.com/youtubei/v1/player",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"videoId":"aircAruvnKk"}',
      },
    );
    expect(res).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledWith(
      "/__proxy/youtube/youtubei/v1/player",
      expect.objectContaining({
        method: "POST",
        body: '{"videoId":"aircAruvnKk"}',
      }),
    );

    capacitorMocks.isNativePlatform.mockReturnValue(true);
    capacitorMocks.post.mockResolvedValue({
      status: 200,
      url: "https://www.youtube.com/youtubei/v1/player",
      data: { playabilityStatus: { status: "OK" } },
      headers: {},
    });

    const nativeRes = await fetcher.fetchText(
      "https://www.youtube.com/youtubei/v1/player",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"videoId":"aircAruvnKk"}',
      },
    );
    expect(capacitorMocks.post).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://www.youtube.com/youtubei/v1/player",
        data: { videoId: "aircAruvnKk" },
      }),
    );
    expect(nativeRes).toBe('{"playabilityStatus":{"status":"OK"}}');
  });
});
