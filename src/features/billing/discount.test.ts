import { describe, expect, it } from "vitest";
import {
  getDiscountLabel,
  getEffectiveDiscountWithPromo,
  getVolumeDiscount,
} from "@/features/billing/discount";

describe("getVolumeDiscount", () => {
  it("returns null for a negative quantity", () => {
    expect(getVolumeDiscount(-1)).toBeNull();
  });

  it("returns 0 for zero", () => {
    expect(getVolumeDiscount(0)).toBe(0);
  });

  it("returns 0 just below the first tier", () => {
    expect(getVolumeDiscount(4)).toBe(0);
  });

  it("returns 10% at the 5-seat tier boundary", () => {
    expect(getVolumeDiscount(5)).toBe(10);
  });

  it("stays at 10% just below the next tier", () => {
    expect(getVolumeDiscount(9)).toBe(10);
  });

  it("returns 15% at the 10-seat tier boundary", () => {
    expect(getVolumeDiscount(10)).toBe(15);
  });

  it("stays at 15% just below the top tier", () => {
    expect(getVolumeDiscount(24)).toBe(15);
  });

  it("returns 20% at the 25-seat tier boundary", () => {
    expect(getVolumeDiscount(25)).toBe(20);
  });

  it("caps at 20% for very large quantities", () => {
    expect(getVolumeDiscount(10_000)).toBe(20);
  });
});

describe("getEffectiveDiscountWithPromo", () => {
  it("returns none/0 when no discount applies", () => {
    expect(getEffectiveDiscountWithPromo(1)).toEqual({
      discountPercentage: 0,
      discountType: "none",
    });
  });

  it("picks the volume discount when it is the largest", () => {
    expect(getEffectiveDiscountWithPromo(25, 5, 0)).toEqual({
      discountPercentage: 20,
      discountType: "volume",
    });
  });

  it("picks the organization discount when it is the largest", () => {
    expect(getEffectiveDiscountWithPromo(5, 30, 0)).toEqual({
      discountPercentage: 30,
      discountType: "organization",
    });
  });

  it("picks the promo discount when it is the largest", () => {
    expect(getEffectiveDiscountWithPromo(5, 0, 25)).toEqual({
      discountPercentage: 25,
      discountType: "promo",
    });
  });

  it("breaks promo-vs-organization ties in favor of promo", () => {
    // discount.ts:43-50 checks promo first, so it wins an exact tie.
    expect(getEffectiveDiscountWithPromo(0, 30, 30)).toEqual({
      discountPercentage: 30,
      discountType: "promo",
    });
  });

  it("breaks organization-vs-volume ties in favor of organization", () => {
    // At quantity 10 the volume discount is 15; an equal org discount wins
    // because organization is checked before volume.
    expect(getEffectiveDiscountWithPromo(10, 15, 0)).toEqual({
      discountPercentage: 15,
      discountType: "organization",
    });
  });

  it("defaults org and promo discounts to 0 when omitted", () => {
    expect(getEffectiveDiscountWithPromo(10)).toEqual({
      discountPercentage: 15,
      discountType: "volume",
    });
  });
});

describe("getDiscountLabel", () => {
  it("falls back to 'Discount' for the none type", () => {
    expect(getDiscountLabel("none", 10)).toBe("Discount");
  });

  it("falls back to 'Discount' at 0%", () => {
    expect(getDiscountLabel("organization", 0)).toBe("Discount");
  });

  it("labels organization discounts", () => {
    expect(getDiscountLabel("organization", 20)).toBe("Organization Discount");
  });

  it("labels volume discounts", () => {
    expect(getDiscountLabel("volume", 15)).toBe("Volume Discount");
  });

  it("labels promo discounts", () => {
    expect(getDiscountLabel("promo", 25)).toBe("Promo Code");
  });
});
