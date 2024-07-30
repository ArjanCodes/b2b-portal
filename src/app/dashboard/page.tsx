import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SeatsTable } from "./seats-table";

export default async function Home() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const seats = await searchSeats({
    organizationId: user.organizationId,
  });

  const assignedSeats = seats.filter((seat) => seat.assignedAt);
  const remainingSeats = seats.filter((seat) => !seat.assignedAt);

  const productIds = new Set(seats.map((seat) => seat.productId));

  const products = await searchProducts({
    id: {
      in: [...productIds],
    },
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-8 lg:p-6">
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-2xl font-semibold">Welcome back, {user.name}!</h2>
          <p className="text-base text-muted-foreground">
            Here&apos;s a quick overview of your account. You can view your
            products and seats below. To view more details, click on the buttons
            to navigate to the respective pages.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-3">
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{products.length}</CardTitle>
              <CardDescription className="text-base">
                Products purchased
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex justify-center">
              <Button asChild className="w-full" variant="default">
                <Link href="/dashboard/products?filterOwned=true">
                  View products
                </Link>
              </Button>
            </CardFooter>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">
                {seats.length === 0
                  ? "N/A"
                  : `${remainingSeats.length} / ${seats.length}`}
              </CardTitle>
              <CardDescription className="text-base">
                Available seats
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex justify-center">
              <Button asChild className="w-full" variant="default">
                <Link
                  href={`/dashboard/products/${productIds.values().next().value}/seats`}
                >
                  View seats
                </Link>
              </Button>
            </CardFooter>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">
                {seats.length === 0
                  ? "N/A"
                  : `${assignedSeats.length} / ${seats.length}`}
              </CardTitle>
              <CardDescription className="text-base">
                Assigned seats
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex justify-center">
              <Button asChild className="w-full" variant="default">
                <Link
                  href={`/dashboard/products/${productIds.values().next().value}/seats`}
                >
                  View seats
                </Link>
              </Button>
            </CardFooter>
          </Card>
        </div>
        <div>
          <SeatsTable />
        </div>
      </div>
    </main>
  );
}
