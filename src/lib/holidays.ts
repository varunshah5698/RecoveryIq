import holidays from "@/data/india-holidays-2026.json";

export type HolidayType = "gazetted_holiday" | "restricted_holiday";

export interface IndiaHoliday {
  date: string;
  name: string;
  type: HolidayType;
  level: string;
}

/**
 * Central government calendar for 2026. Update this file each year (or swap the
 * source for the India Calendar API when a network-backed calendar is wanted).
 * Gazetted holidays pause digital sends; restricted holidays are advisory only.
 */
export const HOLIDAY_CALENDAR_YEAR = 2026;
export const HOLIDAY_SEND_POLICY = "Gazetted holidays pause digital sends. Restricted holidays are advisory.";

const CALENDAR = holidays as IndiaHoliday[];

const IST_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const IST_WEEKDAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
});

const IST_LABEL = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** YYYY-MM-DD in IST, so a UTC server does not shift the holiday. */
export function istDateKey(date: Date) {
  return IST_DATE.format(date);
}

export function istDateLabel(date: Date) {
  return IST_LABEL.format(date);
}

export function holidaysOn(date: Date): IndiaHoliday[] {
  const key = istDateKey(date);
  return CALENDAR.filter((holiday) => holiday.date === key);
}

export function gazettedHolidayOn(date: Date): IndiaHoliday | null {
  return holidaysOn(date).find((holiday) => holiday.type === "gazetted_holiday") ?? null;
}

/** Next weekday that is not a gazetted holiday. Weekend + holiday aware. */
export function nextWorkingDay(date: Date): Date {
  const candidate = new Date(date);
  for (let step = 0; step < 14; step += 1) {
    candidate.setTime(candidate.getTime() + 86_400_000);
    const weekday = IST_WEEKDAY.format(candidate);
    if (weekday === "Sat" || weekday === "Sun") continue;
    if (gazettedHolidayOn(candidate)) continue;
    return candidate;
  }
  return candidate;
}
