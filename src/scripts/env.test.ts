import { describe, expect, test } from "vitest";
import { conflictingKeys } from "./env";

describe("conflictingKeys", () => {
  test("ignores a key that is absent from the env", () => {
    expect(conflictingKeys({ DATABASE_URL: "dev" }, {})).toEqual([]);
  });

  test("ignores a key with an equal value", () => {
    expect(
      conflictingKeys({ DATABASE_URL: "dev" }, { DATABASE_URL: "dev" }),
    ).toEqual([]);
  });

  test("returns a key with a different value", () => {
    expect(
      conflictingKeys(
        { DATABASE_URL: "dev", APP_ENV: "development" },
        { DATABASE_URL: "prod", APP_ENV: "development" },
      ),
    ).toEqual(["DATABASE_URL"]);
  });
});
