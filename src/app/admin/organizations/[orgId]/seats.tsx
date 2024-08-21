import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { SeatsTable } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationSeats = async (props: Props) => {
  const { organizationId } = props;

  const { user } = await validateLuciaSession();

  const seats = await searchSeats(
    { organizationId },
    {
      orderBy: [
        {
          name: "desc",
        },
        {
          productId: "asc",
        },
      ],
    },
  );

  const productIds = new Set(seats.map((s) => s.productId));

  const products = await searchProducts({
    id: { in: Array.from(productIds) },
  });

  const tableData = seats.map((seat) => {
    const product = products.find((product) => product.id === seat.productId);

    return {
      id: seat.id,
      name: seat?.name || "",
      email: seat?.email || "",
      product: {
        id: product?.id || "",
        name: product?.name || "",
      },
      assignedAt: seat.assignedAt || new Date(),
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seats</CardTitle>
        <CardDescription>View and manage seats.</CardDescription>
      </CardHeader>
      <CardContent>
        <SeatsTable data={tableData} />
      </CardContent>
      <CardFooter></CardFooter>
    </Card>
  );
};
