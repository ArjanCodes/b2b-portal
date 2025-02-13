import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { LoadingImage } from "@/components/ui/loading-image";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchSeats } from "@/lib/crud/seats";
import { ShoppingCart, UserRoundIcon, UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  id: string;
  imageUrl: string;
  name: string;
  description: string;
};

export const CourseCard = async (props: Props) => {
  const { id, imageUrl, name, description } = props;

  const { user } = await validateBrowserSession();

  if (!user) {
    return null;
  }

  const seats = await searchSeats({
    organizationId: user.organizationId,
    courseId: id,
  });

  const remainingSeats = seats.filter((seat) => seat.assignedAt === null);

  return (
    <Card className="flex h-full max-w-full flex-col">
      <CardContent className="flex flex-col gap-4">
        <div className="w-full shrink-0 pt-6">
          <div className="relative">
            <Link
              href={`/dashboard/courses/${
                remainingSeats.length ? `${id}/seats` : `${id}/order`
              }`}
            >
              <LoadingImage
                src={imageUrl}
                alt={name}
                width={1280}
                height={720}
                className="w-full rounded-lg object-cover"
              />
            </Link>
          </div>
        </div>
        <div className="flex h-full flex-col gap-6">
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold">{name}</CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {description}
            </CardDescription>
          </div>
        </div>
      </CardContent>
      <CardFooter className="mt-auto flex w-full flex-col items-center gap-2">
        {seats.length ? (
          <Button size="lg" className="w-full" asChild>
            <Link href={`/dashboard/courses/${id}/seats`}>
              {remainingSeats.length ? (
                <UserRoundPlusIcon className="mr-2 size-4" />
              ) : (
                <UserRoundIcon className="mr-2 size-4" />
              )}
              {remainingSeats.length ? (
                <>
                  Assign seats
                  <span className="ml-1 text-muted">
                    ({remainingSeats.length || 0} remaining)
                  </span>
                </>
              ) : (
                <>View seats</>
              )}
            </Link>
          </Button>
        ) : null}
        <Button size="lg" className="w-full" variant="outline" asChild>
          <Link href={`/dashboard/courses/${id}/order`}>
            <ShoppingCart className="mr-2 size-4" />
            {seats.length ? "Purchase more seats" : "Purchase seats"}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};
