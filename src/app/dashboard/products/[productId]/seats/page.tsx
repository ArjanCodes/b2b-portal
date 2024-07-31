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
import { Separator } from "@/components/ui/separator";
import { validateLuciaSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { notFound, redirect } from "next/navigation";
import { AssignSeat } from "./assign-seat";
import { FileUploadInput } from "./file-upload";
import { SeatsTable } from "./table";

type Props = {
  params: { productId: string };
};

const Seats = async (props: Props) => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const product = await getProductById(props.params.productId);

  if (!product) {
    notFound();
  }

  const seats = await searchSeats({
    organizationId: user.organizationId,
    productId: product.id,
  });

  const assignedSeats = seats.filter((seat) => seat.assignedAt);

  const availableSeats = seats.length - assignedSeats.length;

  const tableData = assignedSeats.map((seat) => {
    return {
      id: seat.id,
      name: seat?.name || "",
      email: seat?.email || "",
      assignedAt: seat.assignedAt || new Date(),
      status:
        seat.assignedAt &&
        Date.now() - seat.assignedAt.getTime() > 24 * 60 * 60 * 1000
          ? "assigned"
          : ("pending" as "assigned" | "pending"),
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
              <BreadcrumbLink href="/dashboard/products">
                Products
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>
              {product ? product.name : "Product"}
            </BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Seats</h1>
      </div>
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-3">
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{seats.length}</CardTitle>
              <CardDescription className="text-base">
                Total seats
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{assignedSeats.length}</CardTitle>
              <CardDescription className="text-base">
                Assigned seats
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{availableSeats}</CardTitle>
              <CardDescription className="text-base">
                Available seats
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assign seats
            </CardTitle>
            <CardDescription className="md:text-base">
              You can assign seats for your team members to join the course.
              There is a grace period of 24 hours for the assigned seats to be
              confirmed. After the grace period, the assigned seats will be made
              permanent.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AssignSeat productId={product.id} />
            <Separator className="my-2" />

            <div className="text-muted-foreground">
              Alternatively, you can bulk upload the list of team members to
              assign seats. The file should be in .xlsx or .csv format.
            </div>

            <FileUploadInput productId={product.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assigned seats
            </CardTitle>
            <CardDescription className="md:text-base">
              You can view the list of assigned seats here. You can also
              unassign seats if the grace period of 24 hours has not passed.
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

export default Seats;
