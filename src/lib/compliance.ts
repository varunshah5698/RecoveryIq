export interface QuietHoursPrefs {
  quietStart: number;
  quietEnd: number;
}

export interface SendEligibilityInput {
  consent: boolean;
  optOut: boolean;
  quietStart: number;
  quietEnd: number;
  maxPerWeek: number;
  messagesLast7Days: number;
  now?: Date;
  timeZone?: string;
}

export interface EligibilityResult {
  allowed: boolean;
  reason: string;
  code: "OK" | "NO_CONSENT" | "OPTED_OUT" | "QUIET_HOURS" | "FREQUENCY_CAP";
}

/** Hour of day (0-23) in the given time zone, defaulting to IST for Indian portfolios. */
export function hourInTimeZone(date: Date, timeZone = "Asia/Kolkata") {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    timeZone,
  }).format(date);
  return Number(formatted.slice(0, 2)) % 24;
}

export function isQuietHour(date: Date, prefs: QuietHoursPrefs, timeZone = "Asia/Kolkata") {
  const hour = hourInTimeZone(date, timeZone);
  const { quietStart, quietEnd } = prefs;
  if (quietStart === quietEnd) return false;
  if (quietStart > quietEnd) return hour >= quietStart || hour < quietEnd;
  return hour >= quietStart && hour < quietEnd;
}

export function evaluateSendEligibility(input: SendEligibilityInput): EligibilityResult {
  if (!input.consent) {
    return { allowed: false, code: "NO_CONSENT", reason: "Borrower has not consented to digital contact." };
  }
  if (input.optOut) {
    return { allowed: false, code: "OPTED_OUT", reason: "Borrower has opted out of digital communication." };
  }
  if (isQuietHour(input.now ?? new Date(), input, input.timeZone)) {
    return {
      allowed: false,
      code: "QUIET_HOURS",
      reason: `Outside permitted contact window (${input.quietEnd}:00–${input.quietStart}:00 quiet hours).`,
    };
  }
  if (input.messagesLast7Days >= input.maxPerWeek) {
    return {
      allowed: false,
      code: "FREQUENCY_CAP",
      reason: `Weekly contact cap reached (${input.messagesLast7Days}/${input.maxPerWeek} in the last 7 days).`,
    };
  }
  return { allowed: true, code: "OK", reason: "Within consent, contact window and frequency cap." };
}
