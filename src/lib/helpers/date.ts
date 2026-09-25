export type TimeSpanUnit = "ms" | "s" | "m" | "h" | "d" | "w";

export class TimeSpan {
  constructor(value: number, unit: TimeSpanUnit) {
    this.value = value;
    this.unit = unit;
  }

  public value: number;
  public unit: TimeSpanUnit;

  public milliseconds(): number {
    if (this.unit === "ms") {
      return this.value;
    }
    if (this.unit === "s") {
      return this.value * 1000;
    }
    if (this.unit === "m") {
      return this.value * 1000 * 60;
    }
    if (this.unit === "h") {
      return this.value * 1000 * 60 * 60;
    }
    if (this.unit === "d") {
      return this.value * 1000 * 60 * 60 * 24;
    }
    return this.value * 1000 * 60 * 60 * 24 * 7;
  }

  public seconds(): number {
    return this.milliseconds() / 1000;
  }

  public transform(x: number): TimeSpan {
    return new TimeSpan(Math.round(this.milliseconds() * x), "ms");
  }
}

export function isWithinExpirationDate(date: Date): boolean {
  return Date.now() < date.getTime();
}

export function createDate(timeSpan: TimeSpan): Date {
  return new Date(Date.now() + timeSpan.milliseconds());
}

/**
 * Formats a Unix timestamp (in seconds, as returned by Stripe) as a long
 * en-US date, e.g. "June 4, 2026".
 */
export function formatUnixDateLong(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Formats a Unix timestamp (in seconds, as returned by Stripe) as a short
 * en-US date, e.g. "4 Jun 2026".
 */
export function formatUnixDateShort(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Formats a date as an en-GB date-time in the Europe/Amsterdam timezone.
 */
export function formatDateTime(date: Date | string | number): string {
  return new Date(date).toLocaleString("en-GB", {
    timeZone: "Europe/Amsterdam",
  });
}

/**
 * Formats a date as a browser-locale date followed by time, e.g.
 * "6/4/2026 2:30:45 PM". Preserves the original date + " " + time output
 * (note: no comma separator, unlike toLocaleString()).
 */
export function formatLocalDateTime(date: Date): string {
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
}

const shortDateParts = (date: Date, withTime: boolean) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...(withTime && { hour: "2-digit", minute: "2-digit", hour12: false }),
      timeZone: "Europe/Amsterdam",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );

export function formatDateShort(date: Date): string {
  const { day, month, year } = shortDateParts(date, false);
  return `${day} ${month} ${year}`;
}

export function formatDateTimeShort(date: Date): string {
  const { day, month, year, hour, minute } = shortDateParts(date, true);
  return `${day} ${month} ${year}, ${hour}:${minute}`;
}

export function formatUnixDate(timestamp: number): string {
  return formatDateShort(new Date(timestamp * 1000));
}
