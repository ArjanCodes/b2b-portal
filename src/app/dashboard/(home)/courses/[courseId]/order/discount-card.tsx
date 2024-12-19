import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

export function DiscountHoverCard() {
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

      <HoverCardContent>
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Discount Tiers</h4>
          <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
            <li>&lt;5 seats: no discount</li>
            <li>5-9 seats: 10% discount</li>
            <li>10-24 seats: 15% discount</li>
            <li>25-49 seats: 20% discount</li>
            <li>50+ seats: 25% discount</li>
          </ul>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
