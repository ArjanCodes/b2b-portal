import { Badge } from "@/components/ui/badge";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { VOLUME_DISCOUNT_TIERS } from "@/lib/discount";

interface DiscountHoverCardProps {
  organizationDiscountPercentage?: number | null;
  currentDiscountType?: "none" | "organization" | "volume" | "promo";
}

export function DiscountHoverCard({
  organizationDiscountPercentage,
  currentDiscountType,
}: DiscountHoverCardProps) {
  return (
    <HoverCard>
      <div className="inline-flex items-center text-xs text-muted-foreground">
        <div>
          Select a predefined quantity or enter a custom amount. The quantity
          chosen will determine the{" "}
          <HoverCardTrigger asChild>
            <span className="cursor-help underline underline-offset-4">
              discount applied
            </span>
          </HoverCardTrigger>{" "}
          to your order.
        </div>
      </div>

      <HoverCardContent className="w-80">
        <div className="space-y-3">
          {organizationDiscountPercentage &&
            organizationDiscountPercentage > 0 && (
              <div className="border-b pb-3">
                <div className="mb-1 flex items-center justify-between">
                  <h4 className="text-sm font-semibold">
                    Organization Discount
                  </h4>
                  {currentDiscountType === "organization" && (
                    <Badge variant="default" className="text-xs">
                      Active
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  Your organization receives a custom discount:
                </p>
                <div className="mt-2 text-sm font-medium">
                  {organizationDiscountPercentage}% off all purchases
                </div>
              </div>
            )}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <h4 className="text-sm font-semibold">Volume Discounts</h4>
              {currentDiscountType === "volume" && (
                <Badge variant="default" className="text-xs">
                  Active
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Save more when you purchase more seats:
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {VOLUME_DISCOUNT_TIERS.filter(
                (tier) => tier.discountPercentage > 0,
              )
                .sort((a, b) => a.minQuantity - b.minQuantity)
                .map((tier) => (
                  <li key={tier.minQuantity} className="flex justify-between">
                    <span>{tier.minQuantity}+ seats:</span>
                    <span className="font-medium">
                      {tier.discountPercentage}% off
                    </span>
                  </li>
                ))}
            </ul>
          </div>
          {organizationDiscountPercentage &&
            organizationDiscountPercentage > 0 && (
              <p className="border-t pt-2 text-xs text-muted-foreground">
                The best available discount is automatically applied.
              </p>
            )}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
