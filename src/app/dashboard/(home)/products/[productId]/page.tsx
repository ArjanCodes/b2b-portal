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
import { LoadingImage } from "@/components/ui/loading-image";
import { Separator } from "@/components/ui/separator";
import { validateLuciaSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats } from "@/lib/crud/seats";
import { UserCheckIcon, UserIcon } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { AssignSeat } from "./(seats)/assign";
import { BulkAssign } from "./(seats)/bulk-assign";
import { SeatsTable } from "./(seats)/table";

type Props = {
  params: { productId: string };
};

export default async function Page(props: Props) {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const {
    params: { productId },
  } = props;

  const product = await getProductById(productId);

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
            <BreadcrumbItem>Products</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>
              {product ? product.name : "Product"}
            </BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="grid items-center gap-8 p-2 pb-10 xl:grid-cols-2">
        <div className="order-2 space-y-4 xl:order-1">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {product.name}
          </h1>
          <p className="text-base text-muted-foreground md:text-lg">
            {product.description}
          </p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-primary">
              <UserIcon className="size-5" />
              <span className="font-medium">
                {assignedSeats.length === 0
                  ? "No seats assigned"
                  : `${assignedSeats.length} seat${assignedSeats.length > 1 ? "s" : ""} assigned`}
              </span>
            </div>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2 text-primary">
              <UserCheckIcon className="size-5" />
              <span className="font-medium">
                {availableSeats === 0
                  ? "No seats remaining"
                  : `${availableSeats} seat${availableSeats > 1 ? "s" : ""} remaining`}
              </span>
            </div>
          </div>
        </div>
        <div className="order-1 overflow-hidden rounded-lg xl:order-2 xl:w-[480px]">
          <LoadingImage
            src={product.imageUrl!}
            width={480}
            height={270}
            alt={product.name}
          />
        </div>
      </div>
      <div className="flex flex-col gap-8" id="assign">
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

            <BulkAssign productId={product.id} />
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
}
