import { describe, expect, it } from "vitest";
import { evaluateSendEligibility, hourInTimeZone, isQuietHour } from "@/lib/compliance";

const prefs = { quietStart: 20, quietEnd: 9 };
const istDate = (iso: string) => new Date(iso);

describe("quiet hours", () => {
  it("reads the hour in IST regardless of server time zone", () => {
    expect(hourInTimeZone(istDate("2026-06-01T06:30:00Z"))).toBe(12);
    expect(hourInTimeZone(istDate("2026-06-01T18:30:00Z"))).toBe(0);
  });

  it("blocks contact from 20:00 through 08:59 IST", () => {
    expect(isQuietHour(istDate("2026-06-01T14:30:00Z"), prefs)).toBe(true);
    expect(isQuietHour(istDate("2026-06-01T18:30:00Z"), prefs)).toBe(true);
    expect(isQuietHour(istDate("2026-06-01T03:00:00Z"), prefs)).toBe(true);
  });

  it("permits contact at 09:00 and 12:00 IST", () => {
    expect(isQuietHour(istDate("2026-06-01T03:30:00Z"), prefs)).toBe(false);
    expect(isQuietHour(istDate("2026-06-01T06:30:00Z"), prefs)).toBe(false);
  });
});

describe("send eligibility", () => {
  const base = {
    consent: true,
    optOut: false,
    quietStart: 20,
    quietEnd: 9,
    maxPerWeek: 3,
    messagesLast7Days: 1,
    now: istDate("2026-06-01T06:30:00Z"),
  };

  it("allows a compliant send", () => {
    const result = evaluateSendEligibility(base);
    expect(result.allowed).toBe(true);
    expect(result.code).toBe("OK");
  });

  it("blocks when consent is absent", () => {
    const result = evaluateSendEligibility({ ...base, consent: false });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("NO_CONSENT");
  });

  it("blocks opted-out borrowers", () => {
    const result = evaluateSendEligibility({ ...base, optOut: true });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("OPTED_OUT");
  });

  it("blocks during quiet hours", () => {
    const result = evaluateSendEligibility({ ...base, now: istDate("2026-06-01T15:00:00Z") });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("QUIET_HOURS");
  });

  it("blocks when the weekly cap is reached", () => {
    const result = evaluateSendEligibility({ ...base, messagesLast7Days: 3 });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("FREQUENCY_CAP");
  });
});
