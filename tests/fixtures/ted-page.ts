export interface TedFixtureOptions {
  title?: unknown;
  speaker?: unknown;
  canonicalUrl?: unknown;
  publishedAt?: unknown;
  languageCode?: unknown;
  paragraphs?: unknown;
  translation?: unknown;
}

export const TED_URL =
  "https://www.ted.com/talks/jennifer_hu_can_ai_show_us_how_language_works_nov_2026";

/** 构造与 TED 演讲页面结构一致的最小 HTML（合成文字，不含真实文稿）。 */
export function buildTedHtml(options: TedFixtureOptions = {}): string {
  const paragraphs = options.paragraphs ?? [
    {
      __typename: "Paragraph",
      cues: [
        { __typename: "Cue", text: "There's an idea in my head\nthat I want to share.", time: 705 },
        { __typename: "Cue", text: "Um, so I'm moving my mouth.", time: 4917 },
      ],
    },
    { __typename: "Paragraph", cues: [{ __typename: "Cue", text: "(Laughter)", time: 9000 }] },
    {
      __typename: "Paragraph",
      cues: [{ __typename: "Cue", text: "Language is the the human superpower.", time: 12000 }],
    },
  ];

  const translation =
    options.translation === undefined
      ? {
          __typename: "Translation",
          language: { internalLanguageCode: options.languageCode ?? "en" },
          paragraphs,
        }
      : options.translation;

  const data = {
    props: {
      pageProps: {
        videoData: {
          title: options.title ?? "Can AI show us how language works?",
          presenterDisplayName: options.speaker ?? "Jennifer Hu",
          canonicalUrl: options.canonicalUrl ?? TED_URL,
          publishedAt: options.publishedAt ?? "2026-11-20T15:31:11Z",
          internalLanguageCode: "en",
        },
        transcriptData: { translation },
      },
    },
  };

  return `<!doctype html><html><head><title>TED</title></head><body><div id="__next"></div><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(
    data,
  ).replace(/</gu, "\\u003c")}</script></body></html>`;
}
