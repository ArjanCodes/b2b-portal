import { describe, expect, it } from "vitest";
import {
  ellipsis,
  formatCurrencyFromCents,
  initials,
} from "@/lib/helpers/string";

describe("ellipsis", () => {
  it("leaves short strings untouched", () => {
    expect(ellipsis("hello")).toBe("hello");
  });

  it("truncates and appends an ellipsis past the max length", () => {
    expect(ellipsis("abcdefghij", 8)).toBe("abcde...");
  });
});

describe("formatCurrencyFromCents", () => {
  it("formats cents as a grouped en-US EUR string", () => {
    expect(formatCurrencyFromCents(123456, "eur")).toBe("€1,234.56");
  });

  it("uses the currency's own symbol (USD, not a hardcoded €)", () => {
    expect(formatCurrencyFromCents(123456, "usd")).toBe("$1,234.56");
  });

  it("respects a locale override (nl-NL groups with dots, comma decimal)", () => {
    expect(formatCurrencyFromCents(123456, "eur", "nl-NL")).toBe(
      "€\u00A01.234,56",
    );
  });

  it("formats zero", () => {
    expect(formatCurrencyFromCents(0, "eur")).toBe("€0.00");
  });

  it("formats negative amounts", () => {
    expect(formatCurrencyFromCents(-1234, "eur")).toBe("-€12.34");
  });
});

describe("initials", () => {
  it("takes the first letter of the first and last word", () => {
    expect(initials("Daan Vos")).toBe("DV");
  });

  it("skips middle words", () => {
    expect(initials("Anna Maria de Vries")).toBe("AV");
  });

  it("uppercases a single word", () => {
    expect(initials("madonna")).toBe("M");
  });

  it("returns an empty string for blank input", () => {
    expect(initials("  ")).toBe("");
  });
});
