import type { RandomReader } from "@oslojs/crypto/random";
import { generateRandomString } from "@oslojs/crypto/random";
import { encodeBase32LowerCaseNoPadding } from "@oslojs/encoding";
import { alphabet } from "@/lib/helpers/random";

export const random: RandomReader = {
  read(bytes: Uint8Array): void {
    crypto.getRandomValues(bytes);
  },
};

/**
 * A random mixed-case alphanumeric (a-z, A-Z, 0-9) token of `length` characters.
 * Used for app ids and throwaway passwords.
 */
export function randomToken(length = 32): string {
  return generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), length);
}

/**
 * A short code drawn from an unambiguous uppercase alphabet (Crockford-style:
 * no 0/O, 1/I/L). Easy to read off an email and type by hand, while an 8-char
 * default spans ~10^12 values — brute-force resistant where a 6-digit numeric
 * code (10^6) is not. Used for invitation codes that recipients enter manually.
 */
export function readableCode(length = 8): string {
  return generateRandomString(
    random,
    "23456789ABCDEFGHJKMNPQRSTUVWXYZ",
    length,
  );
}

export function generateId(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return generateRandomString(random, alphabet, length);
}

export function generateIdFromEntropySize(size: number): string {
  const buffer = crypto.getRandomValues(new Uint8Array(size));
  return encodeBase32LowerCaseNoPadding(buffer);
}

export interface PasswordHashingAlgorithm {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
}
