import { asBoolean, asNumber, asString } from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { RouteHandlers } from "../service";
import {
  DEFAULT_CURRENCY,
  invalidRequest,
  list,
  nowInSeconds,
  ok,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";

/** Coupons and the promotion codes that resolve to them. */

export interface CouponRecord {
  id: string;
  name: string | null;
  percent_off: number | null;
  amount_off: number | null;
  duration: string;
  valid: boolean;
  redeem_by: number | null;
  created: number;
}

export interface PromotionCodeRecord {
  id: string;
  code: string;
  coupon: string;
  active: boolean;
  first_time_transaction: boolean;
  expires_at: number | null;
  created: number;
}

export interface StripeCouponSeed {
  id?: string;
  name?: string | null;
  percentOff?: number | null;
  amountOff?: number | null;
  duration?: string;
  valid?: boolean;
  redeemBy?: number | null;
}

export interface StripePromotionCodeSeed {
  code: string;
  id?: string;
  couponId?: string;
  percentOff?: number | null;
  active?: boolean;
  firstTimeTransaction?: boolean;
  expiresAt?: number | null;
  couponValid?: boolean;
  couponRedeemBy?: number | null;
}

type DiscountRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.createCoupon
  | typeof STRIPE_ROUTES.getCoupon
  | typeof STRIPE_ROUTES.listPromotionCodes
>;

export function seedCoupon(
  store: StripeStore,
  seed: StripeCouponSeed = {},
): string {
  const id = seed.id ?? store.nextId("coupon");

  store.coupons.set(id, {
    id,
    name: seed.name ?? null,
    percent_off: seed.percentOff ?? null,
    amount_off: seed.amountOff ?? null,
    duration: seed.duration ?? "forever",
    valid: seed.valid ?? true,
    redeem_by: seed.redeemBy ?? null,
    created: nowInSeconds(),
  });

  return id;
}

export function seedPromotionCode(
  store: StripeStore,
  seed: StripePromotionCodeSeed,
): string {
  const couponId =
    seed.couponId ??
    seedCoupon(store, {
      percentOff: seed.percentOff ?? 10,
      valid: seed.couponValid ?? true,
      redeemBy: seed.couponRedeemBy ?? null,
    });

  const id = seed.id ?? store.nextId("promo");
  store.promotionCodes.set(id, {
    id,
    code: seed.code,
    coupon: couponId,
    active: seed.active ?? true,
    first_time_transaction: seed.firstTimeTransaction ?? false,
    expires_at: seed.expiresAt ?? null,
    created: nowInSeconds(),
  });

  return id;
}

/**
 * What a coupon takes off a subtotal, in the currency's minor unit. Shared by
 * every resource that carries a coupon (invoices, quotes), so a discounted
 * total is computed the same way everywhere: `percent_off` rounds to the
 * nearest cent, `amount_off` never exceeds the subtotal. An absent or unknown
 * coupon discounts nothing.
 */
export function couponDiscount(
  store: StripeStore,
  couponId: string | null,
  subtotal: number,
): number {
  if (!couponId) {
    return 0;
  }

  const coupon = store.coupons.get(couponId);
  if (!coupon) {
    return 0;
  }

  if (coupon.percent_off != null) {
    return Math.round((subtotal * coupon.percent_off) / 100);
  }

  return Math.min(coupon.amount_off ?? 0, subtotal);
}

export function serializeCoupon(coupon: CouponRecord): Record<string, unknown> {
  return {
    id: coupon.id,
    object: "coupon",
    created: coupon.created,
    name: coupon.name,
    percent_off: coupon.percent_off,
    amount_off: coupon.amount_off,
    currency: coupon.amount_off == null ? null : DEFAULT_CURRENCY,
    duration: coupon.duration,
    valid: coupon.valid,
    redeem_by: coupon.redeem_by,
    max_redemptions: null,
    times_redeemed: 0,
    livemode: false,
    metadata: {},
  };
}

function serializePromotionCode(
  promotionCode: PromotionCodeRecord,
): Record<string, unknown> {
  return {
    id: promotionCode.id,
    object: "promotion_code",
    created: promotionCode.created,
    code: promotionCode.code,
    active: promotionCode.active,
    customer: null,
    expires_at: promotionCode.expires_at,
    max_redemptions: null,
    times_redeemed: 0,
    livemode: false,
    metadata: {},
    restrictions: {
      first_time_transaction: promotionCode.first_time_transaction,
      minimum_amount: null,
      minimum_amount_currency: null,
    },
    // The coupon is not auto-expanded on list responses, so the id alone is
    // exactly what Stripe answers with; callers retrieve the coupon by id.
    promotion: {
      type: "coupon",
      coupon: promotionCode.coupon,
    },
  };
}

export function discountRoutes(store: StripeStore): DiscountRoutes {
  return {
    [STRIPE_ROUTES.createCoupon]: (request) => {
      const id = asString(request.input.id) ?? store.nextId("coupon");

      if (store.coupons.has(id)) {
        return invalidRequest(`Coupon already exists: '${id}'`);
      }

      const coupon: CouponRecord = {
        id,
        name: asString(request.input.name) ?? null,
        percent_off: asNumber(request.input.percent_off) ?? null,
        amount_off: asNumber(request.input.amount_off) ?? null,
        duration: asString(request.input.duration) ?? "once",
        valid: true,
        redeem_by: asNumber(request.input.redeem_by) ?? null,
        created: nowInSeconds(),
      };
      store.coupons.set(id, coupon);

      return ok(serializeCoupon(coupon));
    },

    [STRIPE_ROUTES.getCoupon]: (request) =>
      withRecord(store.coupons, request.params.id, "coupon", (coupon) =>
        ok(serializeCoupon(coupon)),
      ),

    [STRIPE_ROUTES.listPromotionCodes]: (request) => {
      const code = asString(request.input.code);
      const active = asBoolean(request.input.active);
      const limit = asNumber(request.input.limit) ?? 10;

      const matches = [...store.promotionCodes.values()]
        .filter((promotionCode) => (code ? promotionCode.code === code : true))
        .filter((promotionCode) =>
          active === undefined ? true : promotionCode.active === active,
        )
        .slice(0, limit);

      return ok(
        list(
          matches.map((promotionCode) => serializePromotionCode(promotionCode)),
          "/v1/promotion_codes",
        ),
      );
    },
  };
}
