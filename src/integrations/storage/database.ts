import Dexie, { type Table } from "dexie";

import type {
  AppSetting,
  Article,
  CheckInRecord,
  Highlight,
  VocabularyWord,
} from "../../shared/domain";

export const ARTICLE_READING_DATABASE_NAME = "article-reading";

export class ReadingDatabase extends Dexie {
  articles!: Table<Article, string>;
  highlights!: Table<Highlight, string>;
  settings!: Table<AppSetting, string>;
  vocabulary!: Table<VocabularyWord, string>;
  checkIns!: Table<CheckInRecord, string>;

  constructor(name = ARTICLE_READING_DATABASE_NAME) {
    super(name);

    this.version(1).stores({
      articles: "&id, updatedAt, title",
      highlights: "&id, articleId, [articleId+from], kind",
      settings: "&key",
    });

    this.version(2).stores({
      articles: "&id, updatedAt, title",
      highlights: "&id, articleId, [articleId+from], kind",
      settings: "&key",
    });

    this.version(3).stores({
      articles: "&id, updatedAt, title",
      highlights: "&id, articleId, [articleId+from], kind",
      settings: "&key",
      vocabulary: "&id, word, stage, nextReviewAt, status, updatedAt",
      checkIns: "&id, date, isCompleted",
    });
  }
}
