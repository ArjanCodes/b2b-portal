import { ShoppingCart, UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Video } from "@/features/onboarding/video";

type Props = {
  name: string;
};

export const WelcomeCard = (props: Props) => {
  const { name } = props;
  return (
    <Card className="max-w-full">
      <CardHeader>
        <CardTitle>Welcome back, {name}!</CardTitle>
        <CardDescription>
          Watch this video to learn more about the business portal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="aspect-video max-w-2xl">
          <Video />
        </div>
        <p className="text-muted-foreground">
          Click the buttons below to assign seats to learners or purchase more
          seats for your organization.
        </p>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button size="lg" className="w-full sm:w-auto" asChild>
          <Link href="/dashboard/learners">
            <UserRoundPlusIcon className="mr-2 size-4" />
            Assign seats
          </Link>
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="w-full sm:w-auto"
          asChild
        >
          <Link href="/dashboard/courses">
            <ShoppingCart className="mr-2 size-4" />
            Purchase seats
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};
