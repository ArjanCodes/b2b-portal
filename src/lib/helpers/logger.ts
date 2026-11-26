import cloneDeep from "lodash.clonedeep";
import traverse from "traverse";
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

const redactSensitiveInfo = winston.format((info) => {
  const infoCopy = cloneDeep(info);

  traverse(infoCopy).forEach(function (value) {
    if (this.isLeaf && typeof value === "string") {
      this.update(redactStripeCustomerData(redactJwt(redactEmail(value))));
    }
  });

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
