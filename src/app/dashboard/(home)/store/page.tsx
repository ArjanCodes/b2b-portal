import { ProductCard } from "@/components/dashboard/analytics/product-card";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const products = await searchProducts({});

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      <div className="grid gap-6">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold md:text-2xl">Store</h1>
        </div>
        <div className="space-y-6">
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
