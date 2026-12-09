import { createHmac, timingSafeEqual } from "node:crypto";
import { encodeBase32NoPadding } from "@oslojs/encoding";

// TOTP (RFC 6238) on HMAC-SHA1, the variant authenticator apps expect.

function hotp(key: Uint8Array, counter: number, digits: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac("sha1", key).update(message).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const value = hash.readUInt32BE(offset) & 0x7fffffff;
  return (value % 10 ** digits).toString().padStart(digits, "0");
}

const counterAt = (unixMs: number, periodInSeconds: number) =>
  Math.floor(unixMs / (periodInSeconds * 1000));

export function generateTOTP(
  key: Uint8Array,
  periodInSeconds: number,
  digits: number,
): string {
  return hotp(key, counterAt(Date.now(), periodInSeconds), digits);
}

// Accepts the code of any period that overlaps now ± the grace period.
export function verifyTOTPWithGracePeriod(
  key: Uint8Array,
  periodInSeconds: number,
  digits: number,
  otp: string,
  gracePeriodInSeconds: number,
): boolean {
  const given = Buffer.from(otp);
  if (given.length !== digits) return false;
  const now = Date.now();
  const last = counterAt(now + gracePeriodInSeconds * 1000, periodInSeconds);
  for (
    let counter = counterAt(now - gracePeriodInSeconds * 1000, periodInSeconds);
    counter <= last;
    counter++
  ) {
    if (timingSafeEqual(Buffer.from(hotp(key, counter, digits)), given)) {
      return true;
    }
  }
  return false;
}

export function createTOTPKeyURI(
  issuer: string,
  accountName: string,
  key: Uint8Array,
  periodInSeconds: number,
  digits: number,
): string {
  const params = new URLSearchParams({
    issuer,
    algorithm: "SHA1",
    secret: encodeBase32NoPadding(key),
    period: periodInSeconds.toString(),
    digits: digits.toString(),
  });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}?${params}`;
}
