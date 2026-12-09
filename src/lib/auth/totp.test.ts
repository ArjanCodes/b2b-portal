import { decodeHex } from "@oslojs/encoding";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createTOTPKeyURI,
  generateTOTP,
  verifyTOTPWithGracePeriod,
} from "./totp";

// The RFC 6238 SHA-1 test key: "12345678901234567890".
const key = decodeHex("3132333435363738393031323334353637383930");

const at = (unixSeconds: number) =>
  vi.spyOn(Date, "now").mockReturnValue(unixSeconds * 1000);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("generateTOTP", () => {
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
  ])("matches the RFC 6238 vector at %i", (time, code) => {
    at(time);
    expect(generateTOTP(key, 30, 8)).toBe(code);
    expect(generateTOTP(key, 30, 6)).toBe(code.slice(2));
  });
});

describe("verifyTOTPWithGracePeriod", () => {
  it("accepts the current code and the previous period's", () => {
    at(59);
    expect(verifyTOTPWithGracePeriod(key, 30, 6, "287082", 30)).toBe(true);
    at(59 + 30);
    expect(verifyTOTPWithGracePeriod(key, 30, 6, "287082", 30)).toBe(true);
  });

  it("rejects a code older than the grace period", () => {
    at(59 + 61);
    expect(verifyTOTPWithGracePeriod(key, 30, 6, "287082", 30)).toBe(false);
  });

  it("rejects a code of the wrong length or with other characters", () => {
    at(59);
    expect(verifyTOTPWithGracePeriod(key, 30, 6, "28708", 30)).toBe(false);
    expect(verifyTOTPWithGracePeriod(key, 30, 6, "28708é", 30)).toBe(false);
  });
});

describe("createTOTPKeyURI", () => {
  it("builds the same URI as before", () => {
    expect(
      createTOTPKeyURI(
        "ArjanCodes-Business",
        "owner+2fa@acme.test",
        decodeHex("0a1b2c3d4e5f60718293a4b5c6d7e8f901234567"),
        30,
        6,
      ),
    ).toBe(
      "otpauth://totp/ArjanCodes-Business:owner%2B2fa%40acme.test?issuer=ArjanCodes-Business&algorithm=SHA1&secret=BINSYPKOL5QHDAUTUS24NV7I7EASGRLH&period=30&digits=6",
    );
  });
});
