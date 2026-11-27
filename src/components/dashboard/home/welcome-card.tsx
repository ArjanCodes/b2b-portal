import { ShoppingCart, UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Video } from "@/features/onboarding/video";

export const WelcomeCard = () => {
  return (
    <Card className="max-w-full">
      <CardContent className="space-y-6 pt-6">
        <p className="max-w-prose text-sm text-muted-foreground">
          Watch this video to learn more about the business portal.
        </p>
        <div className="aspect-video max-w-2xl">
          <Video />
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          Click the buttons below to assign seats to learners or purchase more
          seats for your organization.
        </p>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button variant="outline" className="w-full sm:w-auto" asChild>
          <Link href="/dashboard/learners">
            <UserRoundPlusIcon className="mr-2 size-4" />
            Assign seats
          </Link>
        </Button>
        <Button variant="outline" className="w-full sm:w-auto" asChild>
          <Link href="/dashboard/courses">
            <ShoppingCart className="mr-2 size-4" />
            Purchase seats
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};
