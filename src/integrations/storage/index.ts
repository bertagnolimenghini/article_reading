import { DexieReadingStore } from "./dexie-reading-store";
import { ReadingDatabase } from "./database";

export {
  BackupValidationError,
  parseBackupJson,
  validateArticleValue,
  validateBackupValue,
  validateHighlightValue,
  validateSettingValue,
} from "./backup-validation";
export {
  ARTICLE_READING_DATABASE_NAME,
  ReadingDatabase,
} from "./database";
export {
  ArticleContentVersionError,
  DexieReadingStore,
  HighlightConflictError,
  HighlightPositionError,
  StoredEntityNotFoundError,
  type DexieReadingStoreOptions,
} from "./dexie-reading-store";

const database = new ReadingDatabase();

export const readingStore = new DexieReadingStore(database);
