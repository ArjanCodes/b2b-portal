import { describe, expect, it } from "vitest";
import { COUNTRIES, getCountry } from "@/config/countries";

describe("getCountry", () => {
  it("looks up a country by a lowercase code", () => {
    expect(getCountry("nl")).toEqual({
      code: "NL",
      name: "Netherlands",
      flag: "🇳🇱",
    });
  });

  it("returns undefined for an unknown code", () => {
    expect(getCountry("XX")).toBeUndefined();
  });
});

describe("COUNTRIES", () => {
  it("is sorted by name", () => {
    const names = COUNTRIES.map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
