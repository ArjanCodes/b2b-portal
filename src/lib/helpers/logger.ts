import cloneDeep from "lodash.clonedeep";
import traverse from "traverse";
import * as winston from "winston";
import { environment } from "@/config";

const { combine, timestamp, colorize, simple, json } = winston.format;

const redactEmail = (info: string) => {
  return info.replace(
    // Regex to match email addresses including the most common special characters
    /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    // Add asterisks to hide the email address, only show the first and last character
    (match: string) => `${match[0]}********${match[match.length - 1]}`,
  );
};

const redactJwt = (info: string) => {
  return info.replace(
    // Regex to match JWT tokens
    /([a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+\.[a-zA-Z0-9-_]+)/g,
    // Add asterisks to hide the JWT token, only show the first and last character
    (match: string) => `${match[0]}********${match[match.length - 1]}`,
  );
};

const redactStripeCustomerData = (info: string) => {
  return info.replace(
    // Regex to match Stripe customer IDs and subscription IDs
    /(cus_[a-zA-Z0-9]{14}|sub_[a-zA-Z0-9]{14})/g,
    // Add asterisks to hide the Stripe customer ID, only show the first and last character
    (match: string) => `${match[0]}**************${match[match.length - 1]}`,
  );
};

const redactSensitiveInfo = winston.format((info) => {
  const infoCopy = cloneDeep(info);

  traverse(infoCopy).forEach(function (value) {
    if (this.isLeaf && typeof value === "string") {
      this.update(redactStripeCustomerData(redactJwt(redactEmail(value))));
    }
  });

  // Check meta object for sensitive info
  if (infoCopy.meta) {
    traverse(infoCopy.meta).forEach(function (value) {
      if (this.isLeaf && typeof value === "string") {
        this.update(redactStripeCustomerData(redactJwt(redactEmail(value))));
      }
    });
  }

  return infoCopy;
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
