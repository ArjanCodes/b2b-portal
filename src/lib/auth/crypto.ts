import type { RandomReader } from "@oslojs/crypto/random";
import { generateRandomString } from "@oslojs/crypto/random";
import { encodeBase32LowerCaseNoPadding } from "@oslojs/encoding";
import { alphabet } from "@/lib/helpers/random";

export const random: RandomReader = {
  read(bytes: Uint8Array): void {
    crypto.getRandomValues(bytes);
  },
};

const UNAMBIGUOUS_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function randomToken(length = 32): string {
  return generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), length);
}

// 8 characters from this alphabet span about 10^12 codes, which resists brute force where a 6-digit code (10^6) does not.
export function readableCode(length = 8): string {
  return generateRandomString(random, UNAMBIGUOUS_ALPHABET, length);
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
