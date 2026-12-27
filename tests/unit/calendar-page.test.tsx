import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const storeMocks = vi.hoisted(() => ({
  listCheckIns: vi.fn(),
  listVocabulary: vi.fn(),
  manualCheckIn: vi.fn(),
  updateCheckInNote: vi.fn(),
}));

vi.mock("../../src/entrypoints/web/store-context", () => ({
  useStore: () => ({
    store: storeMocks,
  }),
}));

import { CalendarPage } from "../../src/entrypoints/web/pages/calendar-page";

describe("CalendarPage 学习打卡日历", () => {
  beforeEach(() => {
    storeMocks.listCheckIns.mockReset();
    storeMocks.listVocabulary.mockReset();
    storeMocks.manualCheckIn.mockReset();
    storeMocks.updateCheckInNote.mockReset();
  });

  it("renders calendar with streaks and handles manual checkin", async () => {
    const today = new Date().toISOString().slice(0, 10);
    storeMocks.listCheckIns.mockResolvedValue([
      {
        id: today,
        date: today,
        reviewedCount: 5,
        learnedCount: 2,
        readArticlesCount: 1,
        isCompleted: true,
      },
    ]);
    storeMocks.listVocabulary.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "学习与打卡日历" })).toBeInTheDocument();
    expect(screen.getByText("连续打卡 (Streak)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "✓ 已打卡" })).toBeInTheDocument();
  });

  it("triggers manual check in when clicked", async () => {
    const today = new Date().toISOString().slice(0, 10);
    storeMocks.listCheckIns.mockResolvedValue([]);
    storeMocks.listVocabulary.mockResolvedValue([]);
    storeMocks.manualCheckIn.mockResolvedValue({
      id: today,
      date: today,
      reviewedCount: 0,
      learnedCount: 0,
      readArticlesCount: 0,
      isCompleted: true,
    });

    render(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>,
    );

    const checkinBtn = await screen.findByRole("button", { name: "手动打卡" });
    expect(checkinBtn).toBeInTheDocument();

    fireEvent.click(checkinBtn);
    expect(storeMocks.manualCheckIn).toHaveBeenCalledWith(today);
    expect(await screen.findByRole("button", { name: "✓ 已打卡" })).toBeInTheDocument();
  });

  it("allows recording and saving study notes for a date", async () => {
    const today = new Date().toISOString().slice(0, 10);
    storeMocks.listCheckIns.mockResolvedValue([]);
    storeMocks.listVocabulary.mockResolvedValue([]);
    storeMocks.updateCheckInNote.mockResolvedValue({
      id: today,
      date: today,
      reviewedCount: 0,
      learnedCount: 0,
      readArticlesCount: 0,
      isCompleted: false,
      note: "练习了保研面试自我介绍",
    });

    render(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>,
    );

    const addNoteBtn = await screen.findByRole("button", {
      name: "+ 记录今日心得或反思",
    });
    fireEvent.click(addNoteBtn);

    const input = screen.getByPlaceholderText("记录今日学习心得或口语练习…");
    fireEvent.change(input, { target: { value: "练习了保研面试自我介绍" } });

    const saveBtn = screen.getByRole("button", { name: "保存" });
    fireEvent.click(saveBtn);

    expect(storeMocks.updateCheckInNote).toHaveBeenCalledWith(
      today,
      "练习了保研面试自我介绍",
    );
    expect(await screen.findByText("练习了保研面试自我介绍")).toBeInTheDocument();
  });
});
