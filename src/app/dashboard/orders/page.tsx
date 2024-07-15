import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import Link from "next/link";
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
    select: {
      id: true,
      productId: true,
      totalSeats: true,
    },
  });

  const products = await prisma.product.findMany({
    where: {
      id: {
        in: orders.map((order) => order.productId),
      },
    },
  });

  const aggregatedProducts = products.map((product) => {
    const order = orders.find((order) => order.productId === product.id);

    return {
      ...product,
      orderId: order?.id,
      totalSeats: order?.totalSeats,
    };
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Orders</h1>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {(aggregatedProducts || []).map((product) => (
          <Card key={product.orderId}>
            <CardHeader>
              <CardTitle>{product.name}</CardTitle>
              <CardDescription>{product.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-sm">
                  <span className="font-semibold">Total Seats:</span>{" "}
                  {product.totalSeats}
                </div>
                <Button asChild>
                  <Link href={`/dashboard/orders/${product.orderId}/seats`}>
                    Assign Seats
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
};

export default Page;
