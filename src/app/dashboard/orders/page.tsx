import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";

const Page = async () => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const orders = await prisma.order.findMany({
    where: {
      organizationId: user.organizationId,
    },
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Orders</h1>
        <div>
          {orders.map((order) => (
            <div key={order.id}>{order.productId}</div>
          ))}
        </div>
      </div>
    </main>
  );
};

export default Page;
