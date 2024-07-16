import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { UserRoundPlusIcon } from "lucide-react";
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

  const seats = await prisma.seat.findMany({
    where: {
      productId: id,
      organizationId: user.organizationId,
    },
  });

  const remainingSeats = seats.filter((seat) => seat.assignedAt === null);

  return (
    <Card className="flex flex-col items-start gap-6 rounded-lg p-6 shadow-lg md:flex-row">
      <div className="w-full flex-shrink-0 md:w-1/3">
        <Image
          src={imageUrl!}
          alt="Product Image"
          width={400}
          height={400}
          className="h-64 w-full rounded-lg object-cover"
        />
      </div>
      <div className="flex h-full flex-col-reverse gap-4">
        <div className="flex w-full grow items-center justify-end gap-2">
          <Button size="lg" className="w-full md:w-fit" asChild>
            <Link href={`/dashboard/products/${id}/seats`}>
              <UserRoundPlusIcon className="mr-2 size-4" />
              Assign seats
            </Link>
          </Button>
          <Button
            size="lg"
            className="w-full md:w-fit"
            asChild
            variant="outline"
          >
            Purchase seats
          </Button>
        </div>

        {seats.length ? (
          <>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total seats:</span>
                <span>{seats.length}</span>
              </div>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Remaining seats:</span>
                <span>{remainingSeats.length}</span>
              </div>
            </div>
          </>
        ) : null}

        <div>
          <h3 className="text-2xl font-bold">{name}</h3>
          <p className="text-base text-muted-foreground">{description}</p>
        </div>
      </div>
    </Card>
  );
};

export const ProductCardSkeleton = () => {
  return (
    <Card className="flex animate-pulse flex-col items-start gap-6 rounded-lg p-6 shadow-lg md:flex-row">
      <div className="w-full flex-shrink-0 md:w-1/3">
        <div className="h-64 w-full rounded-lg bg-gray-300" />
      </div>
      <div className="flex h-full flex-col-reverse gap-4">
        <div className="flex w-full grow items-center justify-end gap-2">
          <div className="h-10 w-full rounded bg-gray-300 md:w-fit"></div>
          <div className="h-10 w-full rounded bg-gray-300 md:w-fit"></div>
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
    </Card>
  );
};
