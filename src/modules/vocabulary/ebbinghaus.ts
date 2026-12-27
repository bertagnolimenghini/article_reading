export const EBBINGHAUS_INTERVAL_DAYS = [0, 1, 2, 4, 7, 15, 30] as const;

export type ReviewFeedback = "forgot" | "vague" | "remembered";

export interface ReviewCalculationResult {
  nextStage: number;
  nextReviewDate: string; // YYYY-MM-DD
  status: "learning" | "mastered";
}

/**
 * 获取指定日期的本地 YYYY-MM-DD 字符串
 */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 在基准日期上增加若干天，返回 YYYY-MM-DD
 */
export function addDaysToDate(baseDateStr: string, days: number): string {
  const parts = baseDateStr.split("-").map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

/**
 * 根据艾宾浩斯曲线计算下一次复习阶段与下次复习日期
 */
export function calculateNextReview(
  currentStage: number,
  feedback: ReviewFeedback,
  todayStr: string = toLocalDateString(),
): ReviewCalculationResult {
  if (feedback === "forgot") {
    // 忘记：退回第 1 阶段，明天立即复习
    return {
      nextStage: 1,
      nextReviewDate: addDaysToDate(todayStr, 1),
      status: "learning",
    };
  }

  if (feedback === "vague") {
    // 模糊：保持当前阶段，明天巩固
    const stage = Math.max(1, currentStage);
    return {
      nextStage: stage,
      nextReviewDate: addDaysToDate(todayStr, 1),
      status: "learning",
    };
  }

  // 记住了：向前推进一级
  const nextStage = currentStage + 1;
  const maxStageIndex = EBBINGHAUS_INTERVAL_DAYS.length - 1;

  if (nextStage >= maxStageIndex) {
    // 达到最高阶，标记为已掌握
    return {
      nextStage,
      nextReviewDate: addDaysToDate(todayStr, 30),
      status: "mastered",
    };
  }

  const intervalDays = EBBINGHAUS_INTERVAL_DAYS[nextStage] ?? 1;
  return {
    nextStage,
    nextReviewDate: addDaysToDate(todayStr, intervalDays),
    status: "learning",
  };
}
