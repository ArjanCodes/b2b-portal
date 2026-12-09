import { createHash, randomInt } from "node:crypto";
import { encodeBase32LowerCaseNoPadding } from "@oslojs/encoding";
import { alphabet } from "@/lib/helpers/random";

const UNAMBIGUOUS_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

// Each character is drawn uniformly from `characters`.
export function randomString(characters: string, length: number): string {
  return Array.from(
    { length },
    () => characters[randomInt(characters.length)],
  ).join("");
}

export function randomToken(length = 32): string {
  return randomString(alphabet("a-z", "A-Z", "0-9"), length);
}

// 8 characters from this alphabet span about 10^12 codes, which resists brute force where a 6-digit code (10^6) does not.
export function readableCode(length = 8): string {
  return randomString(UNAMBIGUOUS_ALPHABET, length);
}

export function generateIdFromEntropySize(size: number): string {
  const buffer = crypto.getRandomValues(new Uint8Array(size));
  return encodeBase32LowerCaseNoPadding(buffer);
}

// The stored form of session tokens, API keys and reset tokens.
export function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
