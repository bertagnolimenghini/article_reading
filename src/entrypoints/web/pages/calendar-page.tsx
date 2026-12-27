import { useEffect, useMemo, useState } from "react";
import type { CheckInRecord, VocabularyWord } from "../../../shared/domain";
import {
  addDaysToDate,
  toLocalDateString,
} from "../../../modules/vocabulary/ebbinghaus";
import { useStore } from "../store-context";
import styles from "./calendar.module.css";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

export function CalendarPage() {
  const { store } = useStore();
  const [loading, setLoading] = useState(true);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabularyWord[]>([]);
  const todayStr = useMemo(() => toLocalDateString(), []);

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [editingNote, setEditingNote] = useState(false);
  const [noteInput, setNoteInput] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [ciList, vList] = await Promise.all([
        store.listCheckIns(),
        store.listVocabulary(),
      ]);
      setCheckIns(ciList);
      setVocabulary(vList);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [store]);

  // 映射日期字符串 -> CheckInRecord
  const checkInMap = useMemo(() => {
    const map = new Map<string, CheckInRecord>();
    for (const record of checkIns) {
      map.set(record.date, record);
    }
    return map;
  }, [checkIns]);

  // 计算当前连续打卡天数 (Streak)
  const streakDays = useMemo(() => {
    let count = 0;
    let cursor = todayStr;

    // 如果今天没打卡，允许从昨天算起
    const todayRecord = checkInMap.get(todayStr);
    if (!todayRecord || !todayRecord.isCompleted) {
      cursor = addDaysToDate(todayStr, -1);
    }

    while (true) {
      const record = checkInMap.get(cursor);
      if (record && record.isCompleted) {
        count += 1;
        cursor = addDaysToDate(cursor, -1);
      } else {
        break;
      }
    }
    return count;
  }, [checkInMap, todayStr]);

  // 本月打卡天数
  const monthlyCheckInCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth).padStart(2, "0")}`;
    return checkIns.filter(
      (c) => c.date.startsWith(prefix) && c.isCompleted,
    ).length;
  }, [checkIns, viewYear, viewMonth]);

  // 生成当月网格数据
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const lastDay = new Date(viewYear, viewMonth, 0);
    const totalDaysInMonth = lastDay.getDate();

    // 星期几（0为周日，1为周一，... 转换为 1-7）
    let startDayOfWeek = firstDay.getDay();
    startDayOfWeek = startDayOfWeek === 0 ? 7 : startDayOfWeek;

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
    }> = [];

    // 上个月补足
    const prevMonthLastDay = new Date(viewYear, viewMonth - 1, 0).getDate();
    for (let i = startDayOfWeek - 1; i > 0; i--) {
      const d = prevMonthLastDay - i + 1;
      const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
      const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
      const dateStr = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ dateStr, dayNumber: d, isCurrentMonth: false });
    }

    // 当月
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ dateStr, dayNumber: d, isCurrentMonth: true });
    }

    // 下个月补足成 7 的倍数
    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
      const nextYear = viewMonth === 12 ? viewYear + 1 : viewYear;
      const dateStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ dateStr, dayNumber: d, isCurrentMonth: false });
    }

    return days;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  async function handleCheckIn(date: string) {
    const updated = await store.manualCheckIn(date);
    setCheckIns((prev) => {
      const filtered = prev.filter((c) => c.date !== date);
      return [...filtered, updated];
    });
  }

  async function handleSaveNote() {
    if (!store.updateCheckInNote) return;
    const updated = await store.updateCheckInNote(selectedDate, noteInput);
    setCheckIns((prev) => {
      const filtered = prev.filter((c) => c.date !== selectedDate);
      return [...filtered, updated];
    });
    setEditingNote(false);
  }

  const selectedRecord = checkInMap.get(selectedDate);
  const isSelectedCompleted = selectedRecord?.isCompleted === true;

  return (
    <div className={styles.container}>
      <div>
        <p className="eyebrow">学习追踪</p>
        <h1>学习与打卡日历</h1>
      </div>

      {/* 顶部三项统计 */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>连续打卡 (Streak)</span>
          <span className={styles.statValue}>
            {streakDays} <small style={{ fontSize: 14 }}>天</small>
          </span>
          <span className={styles.statSub}>
            {streakDays > 0 ? "连续完成天数" : "今日尚未打卡"}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>本月打卡</span>
          <span className={styles.statValue}>
            {monthlyCheckInCount} <small style={{ fontSize: 14 }}>天</small>
          </span>
          <span className={styles.statSub}>当月累计学习天数</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>生词掌握</span>
          <span className={styles.statValue}>
            {vocabulary.filter((w) => w.status === "mastered").length} /{" "}
            {vocabulary.length}
          </span>
          <span className={styles.statSub}>已掌握 / 总计生词</span>
        </div>
      </div>

      {/* 月历卡片 */}
      <div className={styles.calendarCard}>
        <div className={styles.calendarHeader}>
          <h2 className={styles.calendarTitle}>
            {viewYear} 年 {viewMonth} 月
          </h2>
          <div className={styles.monthNav}>
            <button
              className={styles.navButton}
              onClick={prevMonth}
              type="button"
            >
              ← 上月
            </button>
            <button
              className={styles.navButton}
              onClick={() => {
                const now = new Date();
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth() + 1);
                setSelectedDate(todayStr);
              }}
              type="button"
            >
              今天
            </button>
            <button
              className={styles.navButton}
              onClick={nextMonth}
              type="button"
            >
              下月 →
            </button>
          </div>
        </div>

        {/* 星期表头 */}
        <div className={styles.weekdayGrid}>
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        {/* 日期格子 */}
        <div className={styles.daysGrid}>
          {calendarDays.map((d) => {
            const isToday = d.dateStr === todayStr;
            const isSelected = d.dateStr === selectedDate;
            const record = checkInMap.get(d.dateStr);
            const isCompleted = record?.isCompleted === true;

            return (
              <button
                key={d.dateStr}
                className={`${styles.dayCell} ${!d.isCurrentMonth ? styles.otherMonth : ""} ${isToday ? styles.today : ""} ${isCompleted ? styles.checkedIn : ""} ${isSelected ? styles.selectedDay : ""}`}
                onClick={() => {
                  setSelectedDate(d.dateStr);
                  setEditingNote(false);
                }}
                type="button"
              >
                <span className={styles.dayNumber}>{d.dayNumber}</span>
                {isCompleted ? <div className={styles.checkedInDot} /> : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* 选中日期详情与操作 */}
      <div className={styles.dayDetailCard}>
        <div className={styles.detailInfo}>
          <strong>{selectedDate} 学习记录</strong>
          <span className="meta-text" style={{ fontSize: 13 }}>
            {selectedRecord
              ? `复习生词 ${selectedRecord.reviewedCount} 个 · 新学 ${selectedRecord.learnedCount} 个 · 阅读 ${selectedRecord.readArticlesCount} 篇`
              : "当天暂无自动学习记录"}
          </span>
          {selectedRecord?.note && !editingNote ? (
            <div className={styles.noteDisplay}>
              <span className={styles.noteLabel}>学习心得：</span>
              <span>{selectedRecord.note}</span>
              <button
                className="button button--ghost"
                style={{ fontSize: 12, padding: "2px 6px", marginLeft: 6 }}
                onClick={() => {
                  setNoteInput(selectedRecord.note || "");
                  setEditingNote(true);
                }}
                type="button"
              >
                编辑
              </button>
            </div>
          ) : null}
          {!selectedRecord?.note && !editingNote ? (
            <button
              className="button button--ghost"
              style={{
                fontSize: 12,
                padding: "2px 0",
                alignSelf: "flex-start",
                color: "var(--accent)",
              }}
              onClick={() => {
                setNoteInput("");
                setEditingNote(true);
              }}
              type="button"
            >
              + 记录今日心得或反思
            </button>
          ) : null}
          {editingNote ? (
            <div className={styles.noteEditor}>
              <input
                className={styles.noteInput}
                maxLength={200}
                placeholder="记录今日学习心得或口语练习…"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
              />
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  className="button button--primary"
                  style={{ fontSize: 12, padding: "4px 10px" }}
                  onClick={handleSaveNote}
                  type="button"
                >
                  保存
                </button>
                <button
                  className="button button--ghost"
                  style={{ fontSize: 12, padding: "4px 10px" }}
                  onClick={() => setEditingNote(false)}
                  type="button"
                >
                  取消
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <button
          className={styles.checkinButton}
          disabled={loading || isSelectedCompleted}
          onClick={() => handleCheckIn(selectedDate)}
          type="button"
        >
          {isSelectedCompleted ? "✓ 已打卡" : "手动打卡"}
        </button>
      </div>
    </div>
  );
}
