export const PERIODS = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "mtd", label: "Month to date" },
  { key: "qtd", label: "Quarter to date" },
  { key: "ytd", label: "Year to date" },
] as const;

export type PeriodKey = (typeof PERIODS)[number]["key"];

export interface PeriodRange {
  key: PeriodKey;
  label: string;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  prevLabel: string;
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function resolvePeriod(key: string | undefined, now = new Date()): PeriodRange {
  const safeKey = (PERIODS.find((p) => p.key === key)?.key ?? "30d") as PeriodKey;
  const end = now;
  const today = startOfDay(now);

  switch (safeKey) {
    case "7d": {
      const start = addDays(today, -6);
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = addDays(start, -7);
      return { key: safeKey, label: "Last 7 days", start, end, prevStart, prevEnd, prevLabel: "Previous 7 days" };
    }
    case "90d": {
      const start = addDays(today, -89);
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = addDays(start, -90);
      return { key: safeKey, label: "Last 90 days", start, end, prevStart, prevEnd, prevLabel: "Previous 90 days" };
    }
    case "mtd": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const daysInPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      const day = Math.min(now.getDate(), daysInPrevMonth);
      const prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, day, 23, 59, 59, 999);
      return { key: safeKey, label: "Month to date", start, end, prevStart: prevMonthStart, prevEnd, prevLabel: "Same days last month" };
    }
    case "qtd": {
      const quarter = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), quarter * 3, 1);
      const prevStart = new Date(now.getFullYear(), quarter * 3 - 3, 1);
      const prevEnd = new Date(now.getFullYear(), quarter * 3, 0, 23, 59, 59, 999);
      return { key: safeKey, label: "Quarter to date", start, end, prevStart, prevEnd, prevLabel: "Previous quarter" };
    }
    case "ytd": {
      const start = new Date(now.getFullYear(), 0, 1);
      const prevStart = new Date(now.getFullYear() - 1, 0, 1);
      const prevEnd = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { key: safeKey, label: "Year to date", start, end, prevStart, prevEnd, prevLabel: "Same period last year" };
    }
    case "30d":
    default: {
      const start = addDays(today, -29);
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = addDays(start, -30);
      return { key: "30d", label: "Last 30 days", start, end, prevStart, prevEnd, prevLabel: "Previous 30 days" };
    }
  }
}

export function monthSeries(now = new Date(), count = 6) {
  const months: { key: string; label: string; start: Date; end: Date }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    months.push({
      key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      label: start.toLocaleString("en-IN", { month: "short" }),
      start,
      end,
    });
  }
  return months;
}

export function inRange(date: Date | null | undefined, start: Date, end: Date) {
  if (!date) return false;
  const time = new Date(date).getTime();
  return time >= start.getTime() && time <= end.getTime();
}

export { addMonths, addDays, startOfDay };
