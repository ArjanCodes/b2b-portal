import { ProductCard } from "@/components/dashboard/analytics/product-card";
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
      <div className="grid gap-6">
        <div className="space-y-6">
          <WelcomeCard name={user.name} />
          <div className="grid gap-6 xl:grid-cols-3">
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
      </div>
    </main>
  );
}
