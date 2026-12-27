import { describe, expect, it } from "vitest";
import {
  addDaysToDate,
  calculateNextReview,
  toLocalDateString,
} from "../../src/modules/vocabulary/ebbinghaus";

describe("ebbinghaus review calculation", () => {
  it("formats local date correctly", () => {
    const d = new Date(2026, 9, 11); // Oct 11, 2026
    expect(toLocalDateString(d)).toBe("2026-10-11");
  });

  it("adds days to date correctly", () => {
    expect(addDaysToDate("2026-10-11", 1)).toBe("2026-10-12");
    expect(addDaysToDate("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDaysToDate("2026-10-11", 7)).toBe("2026-10-18");
  });

  it("advances stage and date when remembered", () => {
    const today = "2026-10-11";
    // Stage 0 -> 1 (+1 day)
    const res1 = calculateNextReview(0, "remembered", today);
    expect(res1.nextStage).toBe(1);
    expect(res1.nextReviewDate).toBe("2026-10-12");
    expect(res1.status).toBe("learning");

    // Stage 1 -> 2 (+2 days)
    const res2 = calculateNextReview(1, "remembered", today);
    expect(res2.nextStage).toBe(2);
    expect(res2.nextReviewDate).toBe("2026-10-13");
    expect(res2.status).toBe("learning");

    // Stage 5 -> 6 (mastered)
    const res6 = calculateNextReview(5, "remembered", today);
    expect(res6.nextStage).toBe(6);
    expect(res6.status).toBe("mastered");
  });

  it("resets to stage 1 when forgotten", () => {
    const today = "2026-10-11";
    const res = calculateNextReview(4, "forgot", today);
    expect(res.nextStage).toBe(1);
    expect(res.nextReviewDate).toBe("2026-10-12");
    expect(res.status).toBe("learning");
  });

  it("keeps current stage when vague and reviews tomorrow", () => {
    const today = "2026-10-11";
    const res = calculateNextReview(3, "vague", today);
    expect(res.nextStage).toBe(3);
    expect(res.nextReviewDate).toBe("2026-10-12");
    expect(res.status).toBe("learning");
  });
});
