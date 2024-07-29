import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchSeats } from "@/lib/crud/seats";
import { ShoppingCart, UserRoundPlusIcon } from "lucide-react";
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

  const { user } = await validateLuciaSession();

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
        <div className="w-full shrink-0 pt-6">
          <Image
            src={imageUrl!}
            alt={name}
            width={400}
            height={400}
            className="w-full rounded-lg object-cover"
          />
        </div>
        <div className="flex h-full flex-col gap-6">
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold">{name}</CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {description}
            </CardDescription>
          </div>
          {/* {seats.length ? (
            <div className="space-y-2 font-medium">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Armchair className="mr-2 size-5" /> Remaining seats:
                </div>
                {remainingSeats.length}
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Armchair className="mr-2 size-5" /> Total seats:
                </div>
                {seats.length}
              </div>
            </div>
          ) : null} */}
        </div>
      </CardContent>
      <CardFooter className="mt-auto flex w-full flex-col items-center gap-2">
        {remainingSeats.length ? (
          <Button size="lg" className="w-full" asChild>
            <Link href={`/dashboard/products/${id}/seats`}>
              <UserRoundPlusIcon className="mr-2 size-4" />
              Assign seats{" "}
              <span className="ml-1 text-muted">
                ({remainingSeats.length || 0} remaining)
              </span>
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
            {remainingSeats.length ? "Purchase more seats" : "Purchase seats"}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};
