import {
  CalendarClockIcon,
  InfinityIcon,
  ShoppingCart,
  UserRoundIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { LoadingImage } from "@/components/ui/loading-image";
import { config } from "@/config";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { getOrganizationById } from "@/features/organizations/db";
import { getSeatsForCourse } from "@/features/seats/db";
import { partitionSeats } from "@/features/seats/term";
import { termLabel } from "@/features/seats/term-label";
import { isActiveOrg } from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  durationDays: number | null;
  imageUrl: string;
  name: string;
  description: string;
  archived?: boolean;
  /** The first card's image is often the largest on screen: don't defer it. */
  eager?: boolean;
};

export const CourseCard = async (props: Props) => {
  const { id, durationDays, imageUrl, name, description, archived, eager } =
    props;

  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  const organization = await getOrganizationById(user.organizationId);

  if (!organization?.stripeCustomerId) {
    return null;
  }

  const customer = await getCustomerWithTaxIds(organization.stripeCustomerId);

  if (!customer) {
    return null;
  }

  const seats = await getSeatsForCourse(user.organizationId, id);
  const { available: remainingSeats, assigned: activeSeats } =
    partitionSeats(seats);
  const ownedSeatCount = remainingSeats.length + activeSeats.length;
  const canOrder = isActiveOrg(organization);
  const purchase = (
    <>
      <ShoppingCart className="mr-2 size-4" />
      {ownedSeatCount ? "Purchase more seats" : "Purchase seats"}
    </>
  );

  return (
    <Card
      className="flex h-full min-w-0 flex-col"
      id={id === config.onboarding.courseId ? "order-step2" : `card_${id}`}
    >
      <CardContent className="flex flex-col gap-4">
        <div className="w-full shrink-0 pt-6">
          <div className="relative">
            <Link
              href={`/dashboard/courses/${
                remainingSeats.length ? `${id}/seats` : `${id}/order`
              }`}
              aria-label={name}
              className={isActiveOrg(organization) ? "" : "pointer-events-none"}
            >
              <LoadingImage
                src={imageUrl}
                alt={name}
                width={1280}
                height={720}
                loading={eager ? "eager" : "lazy"}
                sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 66vw, (min-width: 768px) 55vw, 80vw"
                className="w-full rounded-lg object-cover"
                quality={85}
              />
            </Link>
          </div>
        </div>
        <div className="flex h-full min-w-0 flex-col gap-6">
          <div className="min-w-0 space-y-2">
            <CardTitle className="wrap-break-word leading-tight">
              {name}
            </CardTitle>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {durationDays === null ? (
                <InfinityIcon className="size-4" />
              ) : (
                <CalendarClockIcon className="size-4" />
              )}
              {termLabel(durationDays)}
            </p>
            <CardDescription className="wrap-break-word">
              {description}
            </CardDescription>
          </div>
        </div>
      </CardContent>
      <CardFooter className="mt-auto flex w-full flex-col gap-1">
        {ownedSeatCount ? (
          <Button className="w-full" asChild>
            <Link href={`/dashboard/courses/${id}/seats`}>
              {remainingSeats.length ? (
                <UserRoundPlusIcon className="mr-2 size-4" />
              ) : (
                <UserRoundIcon className="mr-2 size-4" />
              )}
              {remainingSeats.length ? (
                <>
                  Assign seats
                  <span className="ml-1 text-muted">
                    ({remainingSeats.length || 0} remaining)
                  </span>
                </>
              ) : (
                <>View seats</>
              )}
            </Link>
          </Button>
        ) : null}

        {archived ? (
          // Owners keep access, so do not say "archived": it reads as losing it.
          <Button variant="outline" className="w-full" disabled>
            <ShoppingCart className="mr-2 size-4" />
            No longer for sale
          </Button>
        ) : (
          // An organization waiting for approval can't order yet: a disabled
          // button, not a faded link that the keyboard still reaches.
          <Button
            variant={ownedSeatCount ? "ghost" : "default"}
            size={ownedSeatCount ? "sm" : "default"}
            className={cn("w-full", ownedSeatCount && "text-muted-foreground")}
            id={
              id === config.onboarding.courseId
                ? "order-step3"
                : `purchase_${id}`
            }
            disabled={!canOrder}
            asChild={canOrder}
          >
            {canOrder ? (
              <Link href={`/dashboard/courses/${id}/order`}>{purchase}</Link>
            ) : (
              purchase
            )}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};
