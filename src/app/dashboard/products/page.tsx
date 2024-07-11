import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { config } from "@/config";
import { validateSession } from "@/lib/auth";
import { listProducts } from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";

const Products = async () => {
  if (!config.featureFlags.orderingEnabled) {
    notFound();
  }

  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const products = await listProducts();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Products</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {products.map((product) => {
          return (
            <Card key={product.id}>
              <img
                src={product.image}
                alt={product.name}
                className="h-fit w-full rounded-t-xl object-cover"
              />
              <CardContent className="mt-4">
                <div className="space-y-2">
                  <CardTitle>{product.name}</CardTitle>
                  {product.description ? (
                    <CardDescription>{product.description}</CardDescription>
                  ) : null}
                </div>
              </CardContent>
              <CardFooter>
                <div className="flex items-center gap-2">
                  <div>
                    <p className="text-lg font-medium">${product.prices.usd}</p>
                  </div>
                  <div>OR</div>
                  <div>
                    <p className="text-lg font-medium">€{product.prices.eur}</p>
                  </div>
                </div>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </main>
  );
};

export default Products;
