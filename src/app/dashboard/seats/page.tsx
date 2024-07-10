import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { validateSession } from "@/lib/auth";
import { UserRoundPlusIcon } from "lucide-react";
import { redirect } from "next/navigation";
import { FileUploadInput } from "./file-upload";
import { SeatsTable } from "./table";

type Props = {};

const Seats = async (props: Props) => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const totalSeats = 20;
  const assignedSeats = 12;
  const availableSeats = totalSeats - assignedSeats;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Seats</h1>
      </div>
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-3">
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{totalSeats}</CardTitle>
              <CardDescription className="text-base">
                Total seats
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="items-center">
              <CardTitle className="text-3xl">{assignedSeats}</CardTitle>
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
            <Button className="w-fit">
              <UserRoundPlusIcon className="mr-2 size-4" />
              Assign seats
            </Button>
            <Separator className="my-2" />

            <p className="text-muted-foreground">
              Alternatively, you can bulk upload the list of team members to
              assign seats. The file should be in .xlsx or .csv format.
            </p>

            <FileUploadInput />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assigned seats
            </CardTitle>
            <CardDescription className="md:text-base">
              You can view the list of assigned seats here. You can also confirm
              or revoke the assigned seats.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeatsTable />
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default Seats;
