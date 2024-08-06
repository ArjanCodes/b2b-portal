import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";
import { SeatsTable } from "./table";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  const seats = await searchSeats({
    organizationId: user.organizationId,
    assignedAt: { not: null },
  });

  const productIds = new Set(seats.map((seat) => seat.productId));

  const products = await searchProducts({
    id: {
      in: Array.from(productIds),
    },
  });

  const tableData = seats.map((seat) => {
    const product = products.find((product) => product.id === seat.productId);

    return {
      id: seat.id,
      name: seat?.name || "",
      email: seat?.email || "",
      product: {
        name: product?.name || "",
        id: product?.id || "",
      },
      assignedAt: seat.assignedAt || new Date(),
    };
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard/organization">
                Organization
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Seats</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div>
        <Card>
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assigned seats
            </CardTitle>
            <CardDescription className="md:text-base">
              You can view the list of all assigned seats in your organization.
              You can filter the list by name, email, or product name.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeatsTable data={tableData} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default Page;
