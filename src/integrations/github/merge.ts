import type {
  AppSetting,
  Article,
  BackupFile,
  CheckInRecord,
  Highlight,
  VocabularyWord,
} from "../../shared/domain";
import { BACKUP_FORMAT_VERSION } from "../../shared/domain";
import type { MergeStats } from "./types";

function parseTime(isoString: string | undefined): number {
  if (!isoString) return 0;
  const time = Date.parse(isoString);
  return Number.isNaN(time) ? 0 : time;
}

export function mergeArticles(
  localArticles: Article[],
  remoteArticles: Article[],
): { articles: Article[]; added: number; updated: number } {
  const map = new Map<string, Article>();
  const localMap = new Map<string, Article>();
  localArticles.forEach((a) => localMap.set(a.id, a));

  let added = 0;
  let updated = 0;

  // 先载入本地所有文章
  localArticles.forEach((a) => map.set(a.id, a));

  // 遍历远端文章并增量合并
  remoteArticles.forEach((remote) => {
    const local = localMap.get(remote.id);
    if (!local) {
      // 远端新增的文章，本地原先没有
      map.set(remote.id, remote);
      added++;
    } else {
      // 两端均有该文章，比较更新时间戳
      if (parseTime(remote.updatedAt) > parseTime(local.updatedAt)) {
        map.set(remote.id, remote);
        updated++;
      }
    }
  });

  const merged = Array.from(map.values()).sort(
    (a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt),
  );

  return { articles: merged, added, updated };
}

export function mergeHighlights(
  localHighlights: Highlight[],
  remoteHighlights: Highlight[],
): { highlights: Highlight[]; added: number; updated: number } {
  const map = new Map<string, Highlight>();
  const localMap = new Map<string, Highlight>();
  localHighlights.forEach((h) => localMap.set(h.id, h));

  let added = 0;
  let updated = 0;

  localHighlights.forEach((h) => map.set(h.id, h));

  remoteHighlights.forEach((remote) => {
    const local = localMap.get(remote.id);
    if (!local) {
      map.set(remote.id, remote);
      added++;
    } else {
      // 两端均存在，如果远端更新或远端包含新批注则采用远端
      const remoteHasNote = Boolean(remote.note?.trim());
      const localHasNote = Boolean(local.note?.trim());

      if (
        (!localHasNote && remoteHasNote) ||
        (parseTime(remote.updatedAt) > parseTime(local.updatedAt))
      ) {
        map.set(remote.id, remote);
        updated++;
      }
    }
  });

  const merged = Array.from(map.values()).sort(
    (a, b) => a.from - b.from,
  );

  return { highlights: merged, added, updated };
}

export function mergeVocabulary(
  localVocab: VocabularyWord[] = [],
  remoteVocab: VocabularyWord[] = [],
): { vocabulary: VocabularyWord[]; added: number; updated: number } {
  const map = new Map<string, VocabularyWord>();
  const localMap = new Map<string, VocabularyWord>();

  localVocab.forEach((v) => {
    localMap.set(v.word.toLowerCase(), v);
    map.set(v.word.toLowerCase(), v);
  });

  let added = 0;
  let updated = 0;

  remoteVocab.forEach((remote) => {
    const key = remote.word.toLowerCase();
    const local = localMap.get(key);

    if (!local) {
      map.set(key, remote);
      added++;
    } else {
      // 比较复习进度与时间，选进度更高或更新更新的
      const remoteAdvance =
        remote.stage > local.stage ||
        remote.reviewCount > local.reviewCount ||
        parseTime(remote.updatedAt) > parseTime(local.updatedAt);

      if (remoteAdvance) {
        map.set(key, {
          ...local,
          ...remote,
          meaning: remote.meaning || local.meaning,
          sourceSentence: remote.sourceSentence || local.sourceSentence,
        });
        updated++;
      }
    }
  });

  const merged = Array.from(map.values()).sort(
    (a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt),
  );

  return { vocabulary: merged, added, updated };
}

export function mergeCheckIns(
  localCheckIns: CheckInRecord[] = [],
  remoteCheckIns: CheckInRecord[] = [],
): { checkIns: CheckInRecord[]; count: number } {
  const map = new Map<string, CheckInRecord>();

  localCheckIns.forEach((c) => map.set(c.date, c));

  remoteCheckIns.forEach((remote) => {
    const local = map.get(remote.date);
    if (!local) {
      map.set(remote.date, remote);
    } else {
      // 合并两端打卡数据：打卡状态取或，统计取最大值
      map.set(remote.date, {
        id: local.id || remote.id,
        date: remote.date,
        isCompleted: local.isCompleted || remote.isCompleted,
        completedAt: local.completedAt || remote.completedAt,
        reviewedCount: Math.max(local.reviewedCount || 0, remote.reviewedCount || 0),
        learnedCount: Math.max(local.learnedCount || 0, remote.learnedCount || 0),
        readArticlesCount: Math.max(local.readArticlesCount || 0, remote.readArticlesCount || 0),
        note: remote.note?.trim() || local.note?.trim(),
      });
    }
  });

  const merged = Array.from(map.values()).sort(
    (a, b) => a.date.localeCompare(b.date),
  );

  return { checkIns: merged, count: merged.length };
}

export function mergeSettings(
  localSettings: AppSetting[] = [],
  remoteSettings: AppSetting[] = [],
): AppSetting[] {
  const map = new Map<string, AppSetting>();

  // 排除敏感 Token 设置，防止上传到公共备份
  const isSensitiveKey = (key: string) =>
    /token|secret|password|key/i.test(key) && key !== "theme";

  localSettings
    .filter((s) => !isSensitiveKey(s.key))
    .forEach((s) => map.set(s.key, s));

  remoteSettings
    .filter((s) => !isSensitiveKey(s.key))
    .forEach((remote) => {
      const local = map.get(remote.key);
      if (!local || parseTime(remote.updatedAt) > parseTime(local.updatedAt)) {
        map.set(remote.key, remote);
      }
    });

  return Array.from(map.values());
}

/**
 * 将本地数据与 GitHub 远端数据进行双向无损增量合并。
 * 本地独有保留，远端独有合入，冲突项智能选取最新或最完整的一版。
 */
export function mergeBackupData(
  localData: BackupFile,
  remoteData: BackupFile,
): { merged: BackupFile; stats: MergeStats } {
  const { articles, added: addedArticles, updated: updatedArticles } =
    mergeArticles(localData.articles, remoteData.articles);

  const { highlights, added: addedHighlights, updated: updatedHighlights } =
    mergeHighlights(localData.highlights, remoteData.highlights);

  const { vocabulary, added: addedVocabulary, updated: updatedVocabulary } =
    mergeVocabulary(localData.vocabulary, remoteData.vocabulary);

  const { checkIns, count: totalCheckIns } = mergeCheckIns(
    localData.checkIns,
    remoteData.checkIns,
  );

  const settings = mergeSettings(localData.settings, remoteData.settings);

  const merged: BackupFile = {
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    articles,
    highlights,
    settings,
    vocabulary,
    checkIns,
  };

  const stats: MergeStats = {
    addedArticles,
    updatedArticles,
    totalArticles: articles.length,
    addedHighlights,
    updatedHighlights,
    totalHighlights: highlights.length,
    addedVocabulary,
    updatedVocabulary,
    totalVocabulary: vocabulary.length,
    mergedCheckIns: checkIns.length,
    totalCheckIns,
  };

  return { merged, stats };
}
