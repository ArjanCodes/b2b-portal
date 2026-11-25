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

export function formatUnixDateLong(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatUnixDateShort(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

const AGE_UNITS = [
  { unit: "week", milliseconds: 7 * 24 * 60 * 60 * 1000 },
  { unit: "day", milliseconds: 24 * 60 * 60 * 1000 },
  { unit: "hour", milliseconds: 60 * 60 * 1000 },
  { unit: "minute", milliseconds: 60 * 1000 },
] as const satisfies {
  unit: Intl.RelativeTimeFormatUnit;
  milliseconds: number;
}[];

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export const formatAge = (elapsed: number) => {
  const { unit, milliseconds } =
    AGE_UNITS.find((candidate) => elapsed >= candidate.milliseconds) ??
    AGE_UNITS[AGE_UNITS.length - 1];

  return relativeTime.format(-Math.floor(elapsed / milliseconds), unit);
};
