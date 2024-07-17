import { validateSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";
import { ProductCard } from "./product-card";
type Props = {
  showOwned?: boolean;
};

export const Products = async (props: Props) => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  await new Promise((resolve) => setTimeout(resolve, 300));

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
  );
};
