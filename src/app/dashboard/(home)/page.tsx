import { ProductCard } from "@/components/dashboard/analytics/product-card";
import { SeatsPerProduct } from "@/components/dashboard/analytics/seats-per-product";
import { SeatsUsage } from "@/components/dashboard/analytics/seats-usage";
import { WelcomeCard } from "@/components/dashboard/analytics/welcome-card";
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
    <main className="p-4 xl:gap-8 xl:p-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 md:col-span-2">
          <WelcomeCard name={user.name} />
          <div className="grid gap-6 xl:grid-cols-2">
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
        <div className="xl:grid-row-6 grid gap-6">
          <div className="order-last h-full xl:order-first xl:row-span-5">
            <SeatsPerProduct seats={seats} />
          </div>
          <div className="h-full">
            <SeatsUsage seats={seats} />
          </div>
        </div>
      </div>
    </main>
  );
}
