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

type Props = {};

const Page = async (props: Props) => {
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
    return {
      id: seat.id,
      name: seat?.name || "",
      email: seat?.email || "",
      productName: products.find((product) => product.id === seat.productId)
        ?.name,
      assignedAt: seat.assignedAt || new Date(),
    };
  });

  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold md:text-xl">
            Assigned seats
          </CardTitle>
          <CardDescription className="md:text-base">
            You can view the list of assigned seats per product in your
            organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SeatsTable data={tableData} />
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
