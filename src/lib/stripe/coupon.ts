import stripe from "@/lib/stripe";
import { logger } from "../logger";

export const createCouponForPercentage = async (percentage: number) => {
  const coupons = await stripe.coupons.list({
    limit: 100,
  });

  const existingCoupon = coupons.data.find(
    (coupon) => coupon.percent_off === percentage,
  );

  if (existingCoupon) {
    return existingCoupon;
  }

  logger.info(`Creating coupon for ${percentage}% off`);

  const coupon = await stripe.coupons.create({
    percent_off: percentage,
    duration: "forever",
    name: `Discount ${percentage}%`,
  });

  logger.info(`Coupon created for ${percentage}% off: ${coupon.id}`);

  return coupon;
};
