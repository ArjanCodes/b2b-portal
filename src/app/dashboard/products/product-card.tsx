import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { validateSession } from "@/lib/auth";
import { searchSeats } from "@/lib/crud/seats";
import { Armchair, ShoppingCart, UserRoundPlusIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type Props = {
  id: string;
  imageUrl: string;
  name: string;
  description: string;
};

export const ProductCard = async (props: Props) => {
  const { id, imageUrl, name, description } = props;

  const { user } = await validateSession();

  if (!user) {
    return null;
  }

  const seats = await searchSeats({
    organizationId: user.organizationId,
    productId: id,
  });

  const remainingSeats = seats.filter((seat) => seat.assignedAt === null);

  return (
    <Card className="flex h-full flex-col">
      <CardContent className="flex flex-col gap-4">
        <div className="w-full flex-shrink-0 pt-6">
          <Image
            src={imageUrl!}
            alt="Product Image"
            width={400}
            height={400}
            className="w-full rounded-lg object-cover"
          />
        </div>
        <div className="flex h-full flex-col gap-4">
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold">{name}</CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {description}
            </CardDescription>
          </div>
          {seats.length ? (
            <>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center font-semibold text-muted-foreground">
                    <Armchair className="mr-2 size-5" /> Remaining seats:
                  </div>
                  {remainingSeats.length}/{seats.length}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </CardContent>
      <CardFooter className="flex w-full flex-col items-center gap-2">
        {remainingSeats.length ? (
          <Button size="lg" className="w-full" asChild>
            <Link href={`/dashboard/products/${id}/seats`}>
              <UserRoundPlusIcon className="mr-2 size-4" />
              Assign seats
            </Link>
          </Button>
        ) : null}
        <Button size="lg" className="w-full" variant="outline" asChild>
          <Link
            href="https://arjancodes.com/teams/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ShoppingCart className="mr-2 size-4" />
            {remainingSeats.length ? "Get more seats" : "Purchase seats"}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};

export const ProductCardSkeleton = () => {
  return (
    <Card className="flex h-full animate-pulse flex-col">
      <CardContent className="flex flex-col gap-4">
        <div className="w-full flex-shrink-0">
          <div className="h-64 w-full rounded-lg bg-gray-300" />
        </div>
        <div className="flex h-full flex-col-reverse gap-4">
          <div className="flex w-full grow items-center justify-end gap-2">
            <div className="h-10 w-full rounded bg-gray-300"></div>
            <div className="h-10 w-full rounded bg-gray-300"></div>
          </div>
          <div className="grid gap-2">
            <div className="h-4 w-3/4 rounded bg-gray-300"></div>
            <div className="h-4 w-1/2 rounded bg-gray-300"></div>
          </div>
          <div>
            <div className="mb-2 h-6 w-1/4 rounded bg-gray-300"></div>
            <div className="h-4 w-full rounded bg-gray-300"></div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
