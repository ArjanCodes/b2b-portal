import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Products } from "./products";
import { ProductsFilter } from "./products-filter";

const Page = async ({
  searchParams,
}: {
  searchParams?: {
    showOwned?: boolean;
  };
}) => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const showOwned = searchParams?.showOwned;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Products</h1>
      </div>
      <ProductsFilter />
      <Products showOwned={showOwned} />
    </main>
  );
};

export default Page;
