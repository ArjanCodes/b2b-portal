import { describe, expect, it } from "vitest";
import { expiryLabel } from "@/features/seats/expiry-label";

const now = new Date("2026-10-01T10:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

describe("expiryLabel", () => {
  it("shows the date when more than 30 days are left", () => {
    expect(expiryLabel(days(200), now)).toEqual({
      text: "Expires 19 Apr 2027",
      tone: "neutral",
    });
  });

  it("warns with a day count at 30 days or fewer", () => {
    expect(expiryLabel(days(30), now)).toEqual({
      text: "Expires in 30 days",
      tone: "warning",
    });
    expect(expiryLabel(days(15), now)).toEqual({
      text: "Expires in 15 days",
      tone: "warning",
    });
  });

  it("says tomorrow on the last full day", () => {
    expect(expiryLabel(days(1), now)).toEqual({
      text: "Expires tomorrow",
      tone: "warning",
    });
  });

  it("rounds a partial day up", () => {
    expect(expiryLabel(days(0.5), now)).toEqual({
      text: "Expires tomorrow",
      tone: "warning",
    });
  });

  it("shows the date once expired", () => {
    expect(expiryLabel(days(-35), now)).toEqual({
      text: "Expired 27 Aug 2026",
      tone: "expired",
    });
    expect(expiryLabel(now, now).tone).toBe("expired");
  });
});
