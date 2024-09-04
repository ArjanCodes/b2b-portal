import { OwnedProducts } from "@/components/dashboard/analytics/owned-products";
import { SeatsPerProduct } from "@/components/dashboard/analytics/seats-per-product";
import { SeatsUsage } from "@/components/dashboard/analytics/seats-usage";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const seats = await searchSeats({ organizationId: user.organizationId });

  const productsIds = new Set(seats.map((seat) => seat.productId));

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-8 lg:p-6">
      <div className="grid gap-6">
        <div className="pb-4">
          <h2 className="text-2xl font-semibold">Welcome back, {user.name}!</h2>
          <p className="max-w-3xl text-pretty text-base text-muted-foreground">
            Here&apos;s a quick overview of your account. You can view your
            total seats and seats per course below. To view more details, click
            on the buttons to navigate to the respective pages.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="grid grid-rows-4 gap-6">
            <div className="row-span-1 h-full">
              <SeatsUsage seats={seats} />
            </div>
            <div className="row-span-3">
              <SeatsPerProduct seats={seats} />
            </div>
          </div>
          <div className="col-span-2 grid h-full gap-6">
            <div>
              <Card className="relative">
                <div className="absolute left-0 h-full w-2 rounded-bl-md rounded-tl-md bg-primary" />
                <CardHeader>
                  <CardTitle className="text-3xl">Products</CardTitle>
                  <CardDescription>
                    Here&apos;s a list of all the products you own.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
            <div className="h-full">
              <OwnedProducts productsIds={productsIds} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
