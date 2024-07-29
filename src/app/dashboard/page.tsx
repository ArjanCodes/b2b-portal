import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";
import { ProductCard } from "./products/product-card";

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

  const productIds = new Set(seats.map((seat) => seat.productId));

  const products = await searchProducts({
    id: {
      in: [...productIds],
    },
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="grid gap-3">
        <h1 className="text-lg font-semibold md:text-2xl">
          Welcome back, {user.name}!
        </h1>
        <p className="text-muted-foreground">
          You can view the products you own and seats you have assigned here. To
          manage your products and seats, you can use the sidebar on the left.
        </p>
      </div>
      <div className="flex flex-col gap-6">
        <h3 className="text-lg font-semibold md:text-xl">Seats</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-3">
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{seats.length || 0}</CardTitle>
              <CardDescription className="text-base">
                Total seats
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">
                {assignedSeats.length || 0}
              </CardTitle>
              <CardDescription className="text-base">
                Assigned seats
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">
                {seats.length - assignedSeats.length || 0}
              </CardTitle>
              <CardDescription className="text-base">
                Remaining seats
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <h3 className="text-lg font-semibold md:text-xl">
            Products you own:
          </h3>
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {(products || []).map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                imageUrl={product.imageUrl!}
                name={product.name}
                description={product.description!}
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
