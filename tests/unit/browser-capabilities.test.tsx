import { render, screen } from "@testing-library/react";

import {
  findMissingBrowserCapabilities,
  UnsupportedBrowserPage,
} from "../../src/entrypoints/web/browser-capabilities";

describe("浏览器能力检查", () => {
  it("目标能力齐全时允许继续启动", () => {
    expect(
      findMissingBrowserCapabilities({
        crypto: { randomUUID: () => "id" },
        indexedDB: {},
        Intl: { Segmenter: class Segmenter {} },
      }),
    ).toEqual([]);
  });

  it("完整列出缺失的本地运行能力", () => {
    expect(findMissingBrowserCapabilities({})).toEqual([
      "crypto.randomUUID",
      "indexedDB",
      "Intl.Segmenter",
    ]);
  });

  it("用简体中文显示不支持页面且不提供云端降级", () => {
    render(
      <UnsupportedBrowserPage
        missingCapabilities={["indexedDB", "Intl.Segmenter"]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "不支持当前浏览器" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/浏览器本地数据库/u)).toBeInTheDocument();
    expect(screen.getByText(/中英文分词与分句/u)).toBeInTheDocument();
    expect(screen.getByText(/不会改用云端服务/u)).toBeInTheDocument();
  });
});
