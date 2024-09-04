import { ProductCard } from "@/app/dashboard/(home)/products/card";
import { searchProducts } from "@/lib/crud/products";

type Props = {
  productsIds: Set<string>;
};

export const OwnedProducts = async (props: Props) => {
  const { productsIds } = props;

  const products = await searchProducts({
    id: {
      in: Array.from(productsIds),
    },
  });

  return (
    <div className="grid h-full w-full grid-cols-1 gap-6 md:grid-cols-2">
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
  );
};
