import * as winston from "winston";
import { environment } from "@/config";

const { combine, timestamp, colorize, simple, json } = winston.format;

const redactEmail = (info: string) => {
  return info.replace(
    /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    (match: string) => `${match[0]}********${match[match.length - 1]}`,
  );
};

const redactJwt = (info: string) => {
  return info.replace(
    /([a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+)/g,
    (match: string) => `${match[0]}********${match[match.length - 1]}`,
  );
};

const redactStripeCustomerData = (info: string) => {
  return info.replace(
    /(cus_[a-zA-Z0-9]{14}|sub_[a-zA-Z0-9]{14})/g,
    (match: string) => `${match[0]}**************${match[match.length - 1]}`,
  );
};

const redactString = (value: string) =>
  redactStripeCustomerData(redactJwt(redactEmail(value)));

// Returns a redacted copy, so the caller's objects are never changed. Objects become their
// enumerable fields, which is all the JSON log line shows of them, errors included. Objects
// with `toJSON` (dates, ObjectIds) are kept as they are.
export const redact = (
  value: unknown,
  seen = new WeakSet<object>(),
): unknown => {
  if (typeof value === "string") return redactString(value);
  if (typeof value !== "object" || value === null) return value;
  if ("toJSON" in value && typeof value.toJSON === "function") return value;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  const copy = Array.isArray(value)
    ? value.map((entry) => redact(entry, seen))
    : Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, redact(entry, seen)]),
      );
  // Only ancestors count as circular; the same object twice side by side is fine.
  seen.delete(value);
  return copy;
};

// Rewrites only the string keys: winston keeps its own state under symbol keys.
const redactSensitiveInfo = winston.format((info) => {
  for (const key of Object.keys(info)) {
    info[key] = redact(info[key]);
  }
  return info;
});

const loggerFormat =
  environment === "development" ? combine(colorize(), simple()) : json();

type SyslogLevel =
  | "emerg"
  | "alert"
  | "crit"
  | "error"
  | "warning"
  | "notice"
  | "info"
  | "debug";

type Logger = Record<SyslogLevel, winston.LeveledLogMethod>;

const logger: Logger = winston.createLogger({
  levels: winston.config.syslog.levels,
  format: combine(timestamp(), redactSensitiveInfo(), loggerFormat),
  transports: [new winston.transports.Console()],
});

export { logger };
