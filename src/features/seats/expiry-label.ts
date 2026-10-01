import { formatDateShort } from "@/lib/helpers/date";

const DAY_MS = 24 * 60 * 60 * 1000;

export const expiryWarningDays = 30;

export type ExpiryLabel = {
  text: string;
  tone: "neutral" | "warning" | "expired";
};

export function expiryLabel(expiresAt: Date, now = new Date()): ExpiryLabel {
  if (expiresAt <= now) {
    return { text: `Expired ${formatDateShort(expiresAt)}`, tone: "expired" };
  }

  const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS);

  if (daysLeft > expiryWarningDays) {
    return { text: `Expires ${formatDateShort(expiresAt)}`, tone: "neutral" };
  }

  if (daysLeft === 1) {
    return { text: "Expires tomorrow", tone: "warning" };
  }

  return { text: `Expires in ${daysLeft} days`, tone: "warning" };
}
