import { describe, expect, it } from "vitest";
import { gazettedHolidayOn, holidaysOn, istDateKey, nextWorkingDay } from "@/lib/holidays";

describe("India 2026 holiday calendar", () => {
  it("finds a gazetted holiday by IST date", () => {
    const republicDay = gazettedHolidayOn(new Date("2026-01-26T10:00:00+05:30"));
    expect(republicDay?.name).toBe("Republic Day");
  });

  it("uses the IST date even when the server instant is the previous UTC day", () => {
    const instant = new Date("2026-01-25T20:00:00Z"); // 01:30 IST on 26 Jan
    expect(istDateKey(instant)).toBe("2026-01-26");
    expect(gazettedHolidayOn(instant)?.name).toBe("Republic Day");
  });

  it("keeps restricted holidays advisory", () => {
    const newYear = new Date("2026-01-01T12:00:00+05:30");
    expect(holidaysOn(newYear).map((holiday) => holiday.name)).toContain("New Year's Day");
    expect(gazettedHolidayOn(newYear)).toBeNull();
  });

  it("skips the weekend and Republic Day when finding the next working day", () => {
    const saturday = new Date("2026-01-24T12:00:00+05:30");
    expect(istDateKey(nextWorkingDay(saturday))).toBe("2026-01-27");
  });
});
