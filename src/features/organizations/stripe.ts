import stripe from "@/lib/integrations/stripe";
import { logger } from "@/lib/helpers/logger";

export const createCouponForPercentage = async (percentage: number) => {
  const coupons = await stripe.coupons.list({
    limit: 100,
  });

  const existingCoupon = coupons.data.find(
    (coupon) =>
      coupon.percent_off === percentage && coupon.name?.includes("off"),
  );

  if (existingCoupon) {
    logger.info(`Reusing existing coupon for ${percentage}% off`);
    return existingCoupon;
  }

  logger.info(`Creating coupon for ${percentage}% off`);

  const coupon = await stripe.coupons.create({
    percent_off: percentage,
    duration: "forever",
    name: `${percentage}% off`,
  });

  logger.info(`Coupon created for ${percentage}% off: ${coupon.id}`);

  return coupon;
};
