import { validateSession } from "@/lib/auth";
import { getProducts } from "@/lib/crud/products";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const Page = async () => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const products = await getProducts();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Products</h1>
      </div>
      <div>Hello</div>
      <div className="grid gap-4 lg:grid-cols-3">
        {(products || []).map((product) => (
          <Suspense key={product.id} fallback={<ProductCardSkeleton />}>
            <ProductCard
              id={product.id}
              imageUrl={product.imageUrl!}
              name={product.name}
              description={product.description!}
            />
          </Suspense>
        ))}
      </div>
    </main>
  );
};

export default Page;
