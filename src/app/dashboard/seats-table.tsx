import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import { searchProducts } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export const SeatsTable = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    return null;
  }

  const latestSeats = await searchSeats(
    {
      organizationId: user.organizationId,
      assignedAt: {
        not: null,
      },
    },
    {
      take: 5,
      orderBy: {
        assignedAt: "desc",
      },
    },
  );

  if (!latestSeats) {
    return null;
  }

  const productIds = new Set(latestSeats.map((seat) => seat.productId));

  const products = await searchProducts({
    id: {
      in: [...productIds],
    },
  });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:gap-0">
        <div className="grid gap-2">
          <CardTitle>Seats</CardTitle>
          <CardDescription>
            Here are the latest seats assigned to your organization.
          </CardDescription>
        </div>
        <Button asChild className="gap-1 md:ml-auto" variant="secondary">
          <Link
            href={`/dashboard/products/${productIds.values().next().value}/seats`}
          >
            View All
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="hidden md:block">Date</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {latestSeats.map((seat) => (
              <TableRow key={seat.id}>
                <TableCell>
                  <div className="font-medium">{seat.name}</div>
                  <div className="hidden text-sm text-muted-foreground md:inline">
                    {seat.email}
                  </div>
                </TableCell>
                <TableCell>
                  {
                    products.find((product) => product.id === seat.productId)!
                      .name
                  }
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {new Date(seat.assignedAt!).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right">
                  <Badge className="text-xs" variant="outline">
                    {seat.assignedAt!.getTime() + 24 * 60 * 60 * 1000 <
                    Date.now()
                      ? "Assigned"
                      : "Pending"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
