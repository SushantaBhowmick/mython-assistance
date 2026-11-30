const WEEKDAY_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const DEFAULT_LIFE_TIMEZONE = "Asia/Kolkata";

export function formatYmdInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getDayOfWeekInTimeZone(date: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return WEEKDAY_TO_INDEX[weekday] ?? 0;
}

export function getMinutesSinceMidnightInTimeZone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return (hour === 24 ? 0 : hour) * 60 + minute;
}

export function getHourInTimeZone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return hour === 24 ? 0 : hour;
}

export function formatTimeInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatShortWeekdayInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
}

/** UTC range for the calendar day of `date` in `timeZone`. */
export function zonedDayBounds(date: Date, timeZone: string): { start: Date; end: Date } {
  const ymd = formatYmdInTimeZone(date, timeZone);
  const start = zonedWallTimeToUtc(ymd, 0, 0, 0, timeZone);
  const end = zonedWallTimeToUtc(ymd, 23, 59, 59, timeZone);
  end.setMilliseconds(999);
  return { start, end };
}

export function dateOnlyFromYmd(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Wall clock in `timeZone` on calendar day `ymd` → UTC instant. */
export function zonedWallTimeToUtc(
  ymd: string,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return new Date();

  const targetMins = hour * 60 + minute + second / 60;
  let utcMs = Date.UTC(y, m - 1, d, hour, minute, second);

  for (let i = 0; i < 6; i++) {
    const instant = new Date(utcMs);
    const localYmd = formatYmdInTimeZone(instant, timeZone);
    const localMins = getMinutesSinceMidnightInTimeZone(instant, timeZone);
    const [, ld] = localYmd.split("-").map(Number);
    const dayDiff = d - (ld ?? d);
    const minDiff = targetMins - localMins;
    const correctionMs = Math.round((dayDiff * 1440 + minDiff) * 60 * 1000);
    if (correctionMs === 0) break;
    utcMs -= correctionMs;
  }

  return new Date(utcMs);
}