import {
  CalendarClockIcon,
  InfinityIcon,
  ShoppingCart,
  UserRoundIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import Link from "next/link";
import type Stripe from "stripe";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { LoadingImage } from "@/components/ui/loading-image";
import { config } from "@/config";
import { getOrganizationById } from "@/features/organizations/db";
import { getSeatsForCourse } from "@/features/seats/db";
import { partitionSeats } from "@/features/seats/term";
import { termLabel } from "@/features/seats/term-label";
import { isActiveOrg } from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";
import stripe from "@/lib/integrations/stripe";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  durationDays: number | null;
  imageUrl: string;
  name: string;
  description: string;
  archived?: boolean;
};

export const CourseCard = async (props: Props) => {
  const { id, durationDays, imageUrl, name, description, archived } = props;

  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  const organization = await getOrganizationById(user.organizationId);

  if (!organization?.stripeCustomerId) {
    return null;
  }

  const customer = (await stripe.customers.retrieve(
    organization.stripeCustomerId,
    {
      expand: ["tax_ids"],
    },
  )) as Stripe.Customer;

  if (!customer) {
    return null;
  }

  const seats = await getSeatsForCourse(user.organizationId, id);
  const { available: remainingSeats, assigned: activeSeats } =
    partitionSeats(seats);
  const ownedSeatCount = remainingSeats.length + activeSeats.length;

  return (
    <Card
      className="flex h-full flex-col"
      id={id === config.onboarding.courseId ? "order-step2" : `card_${id}`}
    >
      <CardContent className="flex flex-col gap-4">
        <div className="w-full shrink-0 pt-6">
          <div className="relative">
            <Link
              href={`/dashboard/courses/${
                remainingSeats.length ? `${id}/seats` : `${id}/order`
              }`}
              className={isActiveOrg(organization) ? "" : "pointer-events-none"}
            >
              <LoadingImage
                src={imageUrl}
                alt={name}
                width={1280}
                height={720}
                className="w-full rounded-lg object-cover"
                quality={85}
              />
            </Link>
          </div>
        </div>
        <div className="flex h-full flex-col gap-6">
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold">{name}</CardTitle>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {durationDays === null ? (
                <InfinityIcon className="size-4" />
              ) : (
                <CalendarClockIcon className="size-4" />
              )}
              {termLabel(durationDays)}
            </p>
            <CardDescription className="text-base text-muted-foreground">
              {description}
            </CardDescription>
          </div>
        </div>
      </CardContent>
      <CardFooter className="mt-auto flex w-full flex-col items-center gap-2">
        {ownedSeatCount ? (
          <Button size="lg" className="w-full" asChild>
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
          // Course is no longer offered for sale, but owners keep full access —
          // show the slot disabled (keeps cards aligned) without surfacing the
          // internal "archived" state, which could read as "you're losing this".
          <Button variant="outline" size="lg" className="w-full" disabled>
            <ShoppingCart className="mr-2 size-4" />
            No longer for sale
          </Button>
        ) : (
          <Link
            href={`/dashboard/courses/${id}/order`}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "w-full",
              isActiveOrg(organization) ? "" : "pointer-events-none opacity-50",
            )}
            id={
              id === config.onboarding.courseId
                ? "order-step3"
                : `purchase_${id}`
            }
          >
            <ShoppingCart className="mr-2 size-4" />
            {ownedSeatCount ? "Purchase more seats" : "Purchase seats"}
          </Link>
        )}
      </CardFooter>
    </Card>
  );
};
