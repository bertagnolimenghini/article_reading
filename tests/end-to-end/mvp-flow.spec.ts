import { expect, test, type Page } from "@playwright/test";

const APP_ORIGIN = "http://127.0.0.1:4173";
const ARTICLE_DOCUMENT = ".reading-document";

interface PasteArticleOptions {
  expectedLanguage: "zh" | "en";
  html: string;
  sourceUrl?: string;
  text: string;
  title: string;
}

async function clearIndexedDb(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Storage.clearDataForOrigin", {
    origin: APP_ORIGIN,
    storageTypes: "indexeddb",
  });
  await client.detach();
}

async function pasteArticle(
  page: Page,
  {
    expectedLanguage,
    html,
    sourceUrl,
    text,
    title,
  }: PasteArticleOptions,
) {
  await page.goto("/articles/new");

  const pasteTarget = page.getByRole("textbox", {
    name: "文章粘贴区域",
  });
  await expect(pasteTarget).toBeVisible();
  await pasteTarget.evaluate(
    (element, clipboard) => {
      const data = new DataTransfer();
      data.setData("text/html", clipboard.html);
      data.setData("text/plain", clipboard.text);
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: data,
        }),
      );
    },
    { html, text },
  );

  await expect(page.getByText("清洗后的文章预览")).toBeVisible();
  await expect(page.getByLabel("文章语言")).toHaveValue(expectedLanguage);
  await page.getByLabel("文章标题").fill(title);
  if (sourceUrl) {
    await page.getByLabel("来源网址（可选）").fill(sourceUrl);
  }

  await page.getByRole("button", { name: "保存并开始阅读" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
}

async function selectArticleText(page: Page, selectedText: string) {
  const selectionResult = await page
    .locator(ARTICLE_DOCUMENT)
    .evaluate((root, targetText) => {
      const textNodes: Text[] = [];
      const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_TEXT,
      );

      let current = walker.nextNode();
      while (current) {
        textNodes.push(current as Text);
        current = walker.nextNode();
      }

      const fullText = textNodes.map((node) => node.data).join("");
      const startIndex = fullText.indexOf(targetText);
      if (startIndex < 0) {
        return {
          fullText,
          selectedText: "",
          success: false,
        };
      }

      const endIndex = startIndex + targetText.length;
      let consumed = 0;
      let startNode: Text | null = null;
      let startOffset = 0;
      let endNode: Text | null = null;
      let endOffset = 0;

      for (const node of textNodes) {
        const nextConsumed = consumed + node.data.length;

        if (
          startNode === null &&
          startIndex >= consumed &&
          startIndex < nextConsumed
        ) {
          startNode = node;
          startOffset = startIndex - consumed;
        }

        if (
          endNode === null &&
          endIndex >= consumed &&
          endIndex <= nextConsumed
        ) {
          endNode = node;
          endOffset = endIndex - consumed;
          break;
        }

        consumed = nextConsumed;
      }

      if (!startNode || !endNode) {
        return {
          fullText,
          selectedText: "",
          success: false,
        };
      }

      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);

      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);

      const eventTarget = startNode.parentElement ?? root;
      eventTarget.dispatchEvent(
        new MouseEvent("mouseup", {
          bubbles: true,
          cancelable: true,
        }),
      );

      return {
        fullText,
        selectedText: selection?.toString() ?? "",
        success: true,
      };
    }, selectedText);

  expect(
    selectionResult.success,
    `正文中应当存在待选择文本：${selectedText}\n实际正文：${selectionResult.fullText}`,
  ).toBe(true);
  expect(selectionResult.selectedText).toBe(selectedText);
}

async function createHighlight(
  page: Page,
  selectedText: string,
  predictedKind: "单词" | "句子" | "其他",
  savedKind = predictedKind,
) {
  await selectArticleText(page, selectedText);

  const toolbar = page.getByRole("toolbar", { name: "创建高亮" });
  await expect(toolbar).toBeVisible();
  await expect(
    toolbar.getByRole("button", { name: "单词" }),
  ).toBeFocused();
  await expect(
    toolbar.getByRole("button", { name: predictedKind }),
  ).toHaveAttribute("aria-pressed", "true");
  await toolbar.getByRole("button", { name: savedKind }).click();
  await expect(toolbar).toBeHidden();
}

async function expectHighlightCount(page: Page, expectedCount: number) {
  await expect
    .poll(() =>
      page
        .locator(`${ARTICLE_DOCUMENT} [data-highlight-id]`)
        .evaluateAll(
          (elements) =>
            new Set(
              elements
                .map((element) => element.getAttribute("data-highlight-id"))
                .filter(Boolean),
            ).size,
        ),
    )
    .toBe(expectedCount);
}

async function expectNoHorizontalPageOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
}

async function invalidateOnlyHighlight(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("article-reading");
        request.onerror = () =>
          reject(request.error ?? new Error("无法打开测试数据库"));
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            "highlights",
            "readwrite",
          );
          const store = transaction.objectStore("highlights");
          const allRequest = store.getAll();

          allRequest.onerror = () =>
            reject(allRequest.error ?? new Error("无法读取测试高亮"));
          allRequest.onsuccess = () => {
            const highlights = allRequest.result as Array<
              Record<string, unknown>
            >;
            if (highlights.length !== 1 || !highlights[0]) {
              reject(new Error("测试要求数据库中只有一条高亮"));
              return;
            }

            store.put({
              ...highlights[0],
              selectedText: "ALPHA",
            });
          };
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onerror = () =>
            reject(
              transaction.error ?? new Error("无法写入失效高亮"),
            );
        };
      }),
  );
}

async function seedPerformanceDataset(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{
        articleId: string;
        targetHighlightId: string;
      }>((resolve, reject) => {
        const articleId = "performance-article";
        const text = "a".repeat(20_000);
        const timestamp = "2026-07-30T08:00:00.000Z";
        const highlights = Array.from({ length: 100 }, (_, index) => {
          const from = 1 + index * 180;
          const to = from + 10;
          return {
            id: `performance-highlight-${index}`,
            articleId,
            kind:
              index % 3 === 0
                ? "word"
                : index % 3 === 1
                  ? "sentence"
                  : "other",
            from,
            to,
            selectedText: text.slice(from - 1, to - 1),
            prefixText: text.slice(Math.max(0, from - 17), from - 1),
            suffixText: text.slice(to - 1, to + 15),
            articleContentVersion: 1,
            createdAt: timestamp,
            updatedAt: timestamp,
          };
        });

        const request = indexedDB.open("article-reading");
        request.onerror = () =>
          reject(request.error ?? new Error("无法打开性能测试数据库"));
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction(
            ["articles", "highlights"],
            "readwrite",
          );
          transaction.objectStore("articles").put({
            id: articleId,
            title: "长文性能基线",
            sourceUrl: null,
            language: "en",
            contentJson: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text }],
                },
              ],
            },
            plainText: text,
            contentVersion: 1,
            schemaVersion: 1,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
          const highlightStore = transaction.objectStore("highlights");
          highlights.forEach((highlight) => {
            highlightStore.put(highlight);
          });

          transaction.oncomplete = () => {
            database.close();
            resolve({
              articleId,
              targetHighlightId: highlights[50]?.id ?? "",
            });
          };
          transaction.onerror = () =>
            reject(
              transaction.error ?? new Error("无法写入性能测试数据"),
            );
        };
      }),
  );
}

test.beforeEach(async ({ page }) => {
  await clearIndexedDb(page);
  await page.goto("/articles");
  await expect(
    page.getByRole("heading", { level: 2, name: "从第一篇文章开始" }),
  ).toBeVisible();
});

test("完成中英文文章、高亮归集、定位以及 JSON 整体恢复闭环", async (
  { page },
  testInfo,
) => {
  test.setTimeout(90_000);
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin !== APP_ORIGIN
    ) {
      externalRequests.push(request.url());
    }
  });

  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).__unsafeExecuted = false;
  });

  await pasteArticle(page, {
    expectedLanguage: "zh",
    html: `
      <h1>慢读的价值</h1>
      <p>专注让理解更深入。<strong>好的问题</strong>会连接新的想法。</p>
      <blockquote>阅读不是竞速。</blockquote>
      <img src="x" onerror="window.__unsafeExecuted = true">
      <script>window.__unsafeExecuted = true</script>
    `,
    sourceUrl: "https://example.com/zh-reading",
    text: "慢读的价值\n专注让理解更深入。好的问题会连接新的想法。\n阅读不是竞速。",
    title: "中文精读示例",
  });

  await expect(page.locator(`${ARTICLE_DOCUMENT} img`)).toHaveCount(0);
  await expect(page.locator(`${ARTICLE_DOCUMENT} script`)).toHaveCount(0);
  await expect(
    page.evaluate(
      () =>
        (window as unknown as Record<string, unknown>).__unsafeExecuted,
    ),
  ).resolves.toBe(false);

  await pasteArticle(page, {
    expectedLanguage: "en",
    html: `
      <h1>Reading Well</h1>
      <p>Curiosity makes reading deeper. <strong>Careful readers</strong> keep useful phrases.</p>
      <p>Learning grows through reflection.</p>
    `,
    sourceUrl: "https://example.com/en-reading",
    text: [
      "Reading Well",
      "Curiosity makes reading deeper. Careful readers keep useful phrases.",
      "Learning grows through reflection.",
    ].join("\n"),
    title: "English Deep Reading",
  });

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  const titleSearch = page.getByRole("searchbox", {
    name: "按标题搜索",
  });
  await titleSearch.fill("Deep");
  await expect(
    page.getByRole("link", { name: "English Deep Reading", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "中文精读示例", exact: true }),
  ).toHaveCount(0);

  await page
    .getByRole("link", { name: "English Deep Reading", exact: true })
    .click();
  await expect(page.locator(ARTICLE_DOCUMENT)).toContainText(
    "Curiosity makes reading deeper.",
  );
  await expect(page.locator(ARTICLE_DOCUMENT)).toHaveAttribute(
    "contenteditable",
    "false",
  );

  const editMetadataButton = page.getByRole("button", {
    name: "编辑信息",
  });
  await editMetadataButton.click();
  const metadataTitle = page.getByRole("textbox", {
    name: "文章标题",
  });
  await expect(metadataTitle).toBeFocused();
  await metadataTitle.press("Escape");
  await expect(editMetadataButton).toBeFocused();

  await createHighlight(page, "Curiosity", "单词", "其他");
  await expectHighlightCount(page, 1);

  await createHighlight(
    page,
    "Learning grows through reflection.",
    "句子",
  );
  await expectHighlightCount(page, 2);

  await createHighlight(
    page,
    "reading deeper. Careful readers",
    "其他",
  );
  await expectHighlightCount(page, 3);

  const curiosityHighlight = page
    .locator(`${ARTICLE_DOCUMENT} [data-highlight-id]`)
    .filter({ hasText: "Curiosity" });
  await curiosityHighlight.click();

  const editToolbar = page.getByRole("toolbar", {
    name: "编辑已有高亮",
  });
  await expect(editToolbar).toBeVisible();
  await expect(
    editToolbar.getByRole("button", { name: "其他" }),
  ).toHaveAttribute("aria-pressed", "true");
  await editToolbar.getByRole("button", { name: "单词" }).click();
  await expect(editToolbar).toBeHidden();

  await page.reload();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "English Deep Reading",
    }),
  ).toBeVisible();
  await expectHighlightCount(page, 3);

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "高亮总览" }).click();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "English Deep Reading",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /单词\s*1/u }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /句子\s*1/u }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /其他\s*1/u }),
  ).toBeVisible();

  const sentenceSourceLink = page
    .locator("li")
    .filter({ hasText: "Learning grows through reflection." })
    .locator('a[href*="?highlight="]');
  await expect(sentenceSourceLink).toHaveCount(1);
  await sentenceSourceLink.click();
  await expect(page).toHaveURL(/\/articles\/[^?]+\?highlight=[^&]+$/u);
  await expect(
    page.locator(`${ARTICLE_DOCUMENT} .reading-highlight--target`),
  ).toContainText("Learning grows through reflection.");

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "数据备份" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载 JSON 备份" }).click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  expect(backupPath).not.toBeNull();
  await expect(page.getByRole("status")).toContainText(
    "已导出 2 篇文章、3 条高亮和 0 项设置",
  );

  await pasteArticle(page, {
    expectedLanguage: "en",
    html: "<p>This article must disappear after full replacement.</p>",
    text: "This article must disappear after full replacement.",
    title: "Temporary Replacement Check",
  });

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "数据备份" }).click();
  await page.locator('input[type="file"]').setInputFiles(backupPath as string);
  await expect(
    page.getByRole("heading", { name: "备份已通过校验" }),
  ).toBeVisible();
  await expect(page.getByText("2 篇", { exact: true })).toBeVisible();
  await expect(page.getByText("3 条", { exact: true })).toBeVisible();
  await expect(page.getByText("0 项", { exact: true })).toBeVisible();

  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("整体替换当前本地数据");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "确认恢复此备份" }).click();
  await expect(page.getByRole("status")).toContainText(
    "恢复完成：2 篇文章、3 条高亮和 0 项设置",
  );

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await expect(
    page.getByRole("link", { name: "English Deep Reading", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "中文精读示例", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Temporary Replacement Check",
      exact: true,
    }),
  ).toHaveCount(0);

  await page
    .getByRole("link", { name: "English Deep Reading", exact: true })
    .click();
  await expectHighlightCount(page, 3);
  await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath("mvp-reader.png"),
  });
  expect(externalRequests).toEqual([]);
});

test("失效高亮会明确标记、停止定位并允许删除", async ({ page }) => {
  await pasteArticle(page, {
    expectedLanguage: "en",
    html: "<p>alpha beta</p>",
    text: "alpha beta",
    title: "Anchor Integrity Check",
  });
  await createHighlight(page, "alpha", "单词");
  await expectHighlightCount(page, 1);

  await invalidateOnlyHighlight(page);
  await page.reload();

  const sidebar = page.getByRole("complementary");
  await expect(sidebar.getByText("已失效")).toBeVisible();
  await expect(
    sidebar.getByRole("button", {
      name: "高亮已失效：ALPHA",
    }),
  ).toBeDisabled();
  await expect(sidebar.getByText("选中文字与当前原文不一致")).toBeVisible();

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "高亮总览" }).click();
  await expect(page.getByText("已失效")).toBeVisible();
  await expect(
    page
      .locator('a[href*="?highlight="]')
      .filter({ hasText: "ALPHA" }),
  ).toHaveCount(0);

  await page
    .getByRole("link", {
      name: "打开含失效高亮的文章：Anchor Integrity Check",
    })
    .click();
  await sidebar.getByRole("button", { name: "删除", exact: true }).click();
  await expect(sidebar.getByText("还没有高亮")).toBeVisible();
});

test("PDF 阅读副本保留正文高亮编号和完整批注", async ({ page }) => {
  await pasteArticle(page, {
    expectedLanguage: "en",
    html: "<h1>Portable Notes</h1><p>Careful reading makes ideas durable.</p>",
    sourceUrl: "https://example.com/portable-notes",
    text: "Portable Notes\nCareful reading makes ideas durable.",
    title: "Portable Reading Copy",
  });
  await createHighlight(page, "Careful reading", "其他");
  await expectHighlightCount(page, 1);

  const sidebar = page.locator("aside").filter({
    has: page.getByRole("heading", { name: "本篇高亮" }),
  });
  const highlightCard = sidebar.locator("li").filter({
    hasText: "Careful reading",
  });
  await highlightCard.getByRole("button", { name: "添加批注" }).click();
  await highlightCard
    .getByPlaceholder("写下你的批注...")
    .fill("个人理解：慢读让观点留下来。\n\nAI 翻译：认真阅读使想法更持久。");
  await highlightCard.getByRole("button", { name: "保存", exact: true }).click();
  await expect(highlightCard).toContainText("AI 翻译：认真阅读使想法更持久。");

  await page.getByRole("link", { name: "导出 PDF" }).click();
  await expect(page).toHaveURL(/\/articles\/[^/]+\/export$/u);
  await expect(
    page.getByRole("heading", { level: 1, name: "Portable Reading Copy" }),
  ).toBeVisible();
  await expect(page.getByText("1 条有内容的批注", { exact: false })).toBeVisible();
  await expect(
    page.locator('[data-reading-copy-highlight="1"]'),
  ).toContainText("Careful reading");
  await expect(
    page.locator('[data-reading-copy-number="1"]'),
  ).toHaveText("1");
  const readingCopyDocument = page.locator("[data-reading-copy-document]");
  await expect(readingCopyDocument.getByText("ARTICLE READING · 阅读副本")).toHaveCount(0);
  await expect(readingCopyDocument.getByText("高亮与批注", { exact: true })).toHaveCount(0);
  await expect(readingCopyDocument.getByText("导出日期")).toHaveCount(0);
  await expect(readingCopyDocument.getByText("https://example.com/portable-notes")).toHaveCount(0);
  await expect(readingCopyDocument.getByText("正文、高亮与批注阅读副本")).toHaveCount(0);
  await expect(page.getByText(/个人理解：慢读让观点留下来。/u)).toBeVisible();
  await expect(page.getByText(/AI 翻译：认真阅读使想法更持久。/u)).toBeVisible();
});

test("20,000 字符和 100 条高亮的性能基线无明显阻塞", async ({
  page,
}) => {
  const { articleId, targetHighlightId } =
    await seedPerformanceDataset(page);

  const readerStartedAt = Date.now();
  await page.goto(`/articles/${articleId}`);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "长文性能基线",
    }),
  ).toBeVisible();
  await expectHighlightCount(page, 100);
  expect(Date.now() - readerStartedAt).toBeLessThan(8_000);

  const collectionStartedAt = Date.now();
  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "高亮总览" }).click();
  const wordFilter = page.getByRole("button", { name: /单词\s*34/u });
  await expect(wordFilter).toBeVisible();
  await wordFilter.click();
  await expect(page.locator('a[href*="?highlight="]')).toHaveCount(34);
  expect(Date.now() - collectionStartedAt).toBeLessThan(8_000);

  const locateStartedAt = Date.now();
  await page.goto(
    `/articles/${articleId}?highlight=${targetHighlightId}`,
  );
  await expect(
    page.locator(
      `[data-highlight-id="${targetHighlightId}"].reading-highlight--target`,
    ),
  ).toBeVisible();
  expect(Date.now() - locateStartedAt).toBeLessThan(8_000);
});

test("手机剪贴板历史导入后可本地保存、刷新恢复和导航", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile-chrome",
    "此场景只验证手机触控视口。",
  );

  await expectNoHorizontalPageOverflow(page);
  await expect(page.getByRole("navigation", { name: "主导航" })).toBeVisible();

  await page.goto("/articles/new");
  const clipboardHistoryTarget = page.getByRole("textbox", {
    name: "文章粘贴区域",
  });
  await clipboardHistoryTarget.evaluate((element) => {
    element.innerHTML =
      "<div>手机阅读</div><div>这篇文章来自剪贴板历史，并保存在 App 本地。</div>";
    element.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        data: null,
        inputType: "insertFromPaste",
      }),
    );
  });
  await expect(page.getByText("清洗后的文章预览")).toBeVisible();
  await expect(page.getByLabel("文章语言")).toHaveValue("zh");
  await page.getByLabel("文章标题").fill("手机本地存储验证");
  await page.getByRole("button", { name: "保存并开始阅读" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "手机本地存储验证" }),
  ).toBeVisible();
  await expect(page.locator(`${ARTICLE_DOCUMENT} p`)).toHaveCount(2);
  await expectNoHorizontalPageOverflow(page);

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "手机本地存储验证" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await expect(
    page.getByRole("link", { name: "手机本地存储验证", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalPageOverflow(page);

  await page.getByRole("link", { name: "高亮总览" }).click();
  await expectNoHorizontalPageOverflow(page);
  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "数据备份" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "数据备份" }),
  ).toBeVisible();
  await expectNoHorizontalPageOverflow(page);
  await page.getByRole("link", { name: "← 返回文章库" }).click();
  await page.getByRole("link", { name: "设置", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "AI 翻译密钥" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /未配置|已配置/u }),
  ).toBeVisible();
  await expectNoHorizontalPageOverflow(page);
});

test("通过 TED 链接抓取、清理并 AI 校对视频文稿后保存阅读", async ({ page }) => {
  const tedSlug =
    "jennifer_hu_can_ai_show_us_how_language_works_nov_2026";
  const tedUrl = `https://www.ted.com/talks/${tedSlug}`;
  const tedPayload = {
    props: {
      pageProps: {
        videoData: {
          title: "Can AI show us how language works?",
          presenterDisplayName: "Jennifer Hu",
          canonicalUrl: tedUrl,
          publishedAt: "2026-11-20T15:31:11Z",
          internalLanguageCode: "en",
        },
        transcriptData: {
          translation: {
            language: { internalLanguageCode: "en" },
            paragraphs: [
              {
                cues: [
                  {
                    text: "Um, we train models on a large core pus of natural text.",
                    time: 700,
                  },
                ],
              },
              { cues: [{ text: "(Laughter)", time: 3000 }] },
              {
                cues: [
                  {
                    text: "Language is the the uniquely human superpower.",
                    time: 5000,
                  },
                ],
              },
            ],
          },
        },
      },
    },
  };

  await page.route(`**/__proxy/ted/talks/${tedSlug}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(tedPayload)}</script></body></html>`,
    });
  });

  await page.route("https://api.deepseek.com/chat/completions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                paragraphs: [
                  "We train models on a large corpus of natural text.",
                  "Language is the uniquely human superpower.",
                ],
              }),
            },
          },
        ],
      }),
    });
  });

  // 先在本地设置页配置测试密钥（仅存于当前浏览器 localStorage）
  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: /未配置|已配置/u }),
  ).toBeVisible();
  await page.locator("#deepseek-api-key").fill("e2e-local-test-key");
  await page.getByRole("button", { name: /保存密钥|替换密钥/u }).click();
  await expect(page.getByRole("heading", { name: "已配置" })).toBeVisible();

  await page.goto("/articles/new");
  await page.getByLabel("视频链接（获取文稿）").fill(tedUrl);
  await page.getByRole("button", { name: "获取并整理文稿" }).click();

  await expect(page.getByText("清洗后的文章预览")).toBeVisible();
  await expect(page.getByLabel("文章标题")).toHaveValue(
    "Can AI show us how language works?",
  );
  await expect(page.getByLabel("来源网址（可选）")).toHaveValue(tedUrl);
  await expect(
    page.getByRole("status", { name: "视频文稿整理结果" }),
  ).toContainText("AI 校对：修正 1 处");
  await expect(
    page.getByText("We train models on a large corpus of natural text."),
  ).toBeVisible();

  await page.getByRole("button", { name: "保存并开始阅读" }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Can AI show us how language works?",
    }),
  ).toBeVisible();
  await expect(page.locator(`${ARTICLE_DOCUMENT} p`)).toHaveCount(2);
});

test("通过 YouTube 链接抓取自动字幕、AI 纠错并保存阅读", async ({ page }) => {
  const videoId = "aircAruvnKk";
  const youtubeUrl = `https://youtu.be/${videoId}`;

  await page.route("**/__proxy/youtube/youtubei/v1/player", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        playabilityStatus: { status: "OK" },
        videoDetails: {
          title: "But what is a neural network?",
          author: "3Blue1Brown",
        },
        captions: {
          playerCaptionsTracklistRenderer: {
            captionTracks: [
              {
                baseUrl: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&kind=asr`,
                languageCode: "en",
                kind: "asr",
                name: { simpleText: "English" },
              },
            ],
          },
        },
      }),
    });
  });

  await page.route("**/__proxy/youtube/api/timedtext**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/xml; charset=utf-8",
      body: `<?xml version="1.0" encoding="utf-8"?><timedtext format="3"><body>
        <p t="0" d="1000">[Music]</p>
        <p t="1500" d="2000"><s>This</s><s> is</s><s> a</s><s> neural</s><s> net</s><s> work</s><s> trained</s><s> on</s><s> hand</s><s> written</s><s> digits.</s></p>
      </body></timedtext>`,
    });
  });

  await page.route("https://api.deepseek.com/chat/completions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                paragraphs: [
                  "This is a neural network trained on handwritten digits.",
                ],
              }),
            },
          },
        ],
      }),
    });
  });

  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: /未配置|已配置/u }),
  ).toBeVisible();
  await page.locator("#deepseek-api-key").fill("e2e-local-test-key");
  await page.getByRole("button", { name: /保存密钥|替换密钥/u }).click();
  await expect(page.getByRole("heading", { name: "已配置" })).toBeVisible();

  await page.goto("/articles/new");
  await page.getByLabel("视频链接（获取文稿）").fill(youtubeUrl);
  await page.getByRole("button", { name: "获取并整理文稿" }).click();

  await expect(page.getByText("清洗后的文章预览")).toBeVisible();
  await expect(page.getByLabel("文章标题")).toHaveValue(
    "But what is a neural network?",
  );
  await expect(page.getByLabel("来源网址（可选）")).toHaveValue(
    `https://www.youtube.com/watch?v=${videoId}`,
  );
  await expect(
    page.getByRole("status", { name: "视频文稿整理结果" }),
  ).toContainText("YouTube · 3Blue1Brown · 1 段 · English（自动识别）");
  await expect(
    page.getByText("This is a neural network trained on handwritten digits."),
  ).toBeVisible();

  await page.getByRole("button", { name: "保存并开始阅读" }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "But what is a neural network?",
    }),
  ).toBeVisible();
});

test("支持键盘修改正文并保留未改动的高亮，取消选区后高亮工具栏自动消失", async ({
  page,
}) => {
  await pasteArticle(page, {
    expectedLanguage: "en",
    html: "<p>First line stays here.</p><p>Curiosity grows with careful reading.</p>",
    text: "First line stays here.\nCuriosity grows with careful reading.",
    title: "Editable Reader Test",
  });

  // 1. 选词弹出高亮选择卡后，点击空白处使选区消失，选择卡立即收起
  await selectArticleText(page, "First");
  const createToolbar = page.getByRole("toolbar", { name: "创建高亮" });
  await expect(createToolbar).toBeVisible();

  await page.evaluate(() => {
    window.getSelection()?.removeAllRanges();
    document.dispatchEvent(new Event("selectionchange"));
  });
  await expect(createToolbar).toBeHidden();

  // 2. 创建第二段中的高亮
  await createHighlight(page, "Curiosity", "单词");
  await expectHighlightCount(page, 1);

  // 3. 点击“编辑正文”进入键盘编辑模式，在首段插入新内容并保存
  await page.getByRole("button", { name: "编辑正文" }).click();
  await expect(page.locator(ARTICLE_DOCUMENT)).toHaveAttribute(
    "contenteditable",
    "true",
  );
  await page.locator(`${ARTICLE_DOCUMENT} p`).first().click();
  await page.keyboard.press("Home");
  await page.keyboard.type("Updated ");
  await page.getByRole("button", { name: "保存正文" }).click();

  await expect(page.locator(ARTICLE_DOCUMENT)).toHaveAttribute(
    "contenteditable",
    "false",
  );
  await expect(page.locator(ARTICLE_DOCUMENT)).toContainText("Updated First line");
  // 未改动的高亮自动重映射后依然有效
  await expectHighlightCount(page, 1);

  // 刷新后编辑后的正文与重映射高亮仍持久存在
  await page.reload();
  await expect(page.locator(ARTICLE_DOCUMENT)).toContainText("Updated First line");
  await expectHighlightCount(page, 1);
});
