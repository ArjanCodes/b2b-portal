import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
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
import { UserCheckIcon, UserIcon, UserRoundPlusIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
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
              <span className="font-medium">{seats.length} seats</span>
            </div>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2 text-primary">
              <UserCheckIcon className="size-5" />
              <span className="font-medium">
                {availableSeats} seats remaining
              </span>
            </div>
          </div>
          <div className="py-6">
            <Button size="lg" asChild>
              <Link href="#assign">
                <UserRoundPlusIcon className="mr-2 size-4" />
                Assign seats
              </Link>
            </Button>
          </div>
        </div>
        <Image
          src={product.imageUrl!}
          width={480}
          height={350}
          alt={product.name}
          className="order-1 aspect-[16/9] overflow-hidden rounded-lg xl:order-2"
        />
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
