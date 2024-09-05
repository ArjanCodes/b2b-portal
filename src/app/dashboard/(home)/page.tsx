import { ProductCard } from "@/components/dashboard/analytics/product-card";
import { SeatsPerProduct } from "@/components/dashboard/analytics/seats-per-product";
import { SeatsUsage } from "@/components/dashboard/analytics/seats-usage";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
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

  const products = await searchProducts({
    id: {
      in: Array.from(productsIds),
    },
  });

  return (
    <main className="p-4 lg:gap-8 lg:p-6">
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          <div className="pb-4">
            <h2 className="text-2xl font-semibold">
              Welcome back, {user.name}!
            </h2>
            <p className="max-w-3xl text-pretty text-base text-muted-foreground">
              Here&apos;s a quick overview of your account. You can view your
              total seats and seats per course below. To view more details,
              click on the buttons to navigate to the respective pages.
            </p>
          </div>
          <h3 className="text-pretty text-xl font-semibold">Products</h3>
          <div className="grid grid-cols-2 gap-6">
            {products.map((product) => {
              return (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  name={product.name}
                  imageUrl={product.imageUrl!}
                  description={product.description!}
                />
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <div className="h-fit">
            <SeatsUsage seats={seats} />
          </div>
          <div className="h-fit">
            <SeatsPerProduct seats={seats} />
          </div>
        </div>
      </div>
    </main>
  );
}
