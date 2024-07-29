import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchSeats } from "@/lib/crud/seats";
import { Product } from "@prisma/client";
import { UserRoundCheckIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  product: Product;
};

export const ProductCard = async (props: Props) => {
  const { product } = props;

  const { user } = await validateLuciaSession();

  if (!user) {
    return null;
  }

  const seats = await searchSeats({
    organizationId: user.organizationId,
    productId: product.id,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{product.name}</CardTitle>
        <CardDescription className="text-base">
          {product.description}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {seats.length ? (
          <div className="grid gap-6 font-medium">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <UserRoundIcon className="size-5" />
                <span className="ml-2">Total seats: {seats.length}</span>
              </div>
              <div className="flex items-center">
                <UserRoundCheckIcon className="size-5" />
                <span className="ml-2">
                  Remaining seats:{" "}
                  {seats.filter((seat) => seat.assignedAt === null).length}
                </span>
              </div>
            </div>
            <Button asChild>
              <Link href={`/dashboard/products/${product.id}/seats`}>
                View seats
              </Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};
