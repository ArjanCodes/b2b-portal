import { validateSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProductCard, ProductCardSkeleton } from "./product-card";
type Props = {
  showOwned?: boolean;
};

export const Products = async (props: Props) => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  const showOwned = props.showOwned;

  const seats = await searchSeats({
    organizationId: user.organizationId,
  });

  const productIds = new Set(seats.map((seat) => seat.productId));

  const products = await searchProducts({
    id: {
      in: showOwned ? [...productIds] : undefined,
    },
  });

  return (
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
  );
};
