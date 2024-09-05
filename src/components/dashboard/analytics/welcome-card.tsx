import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ShoppingCart, UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";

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
          In this page, you can see an overview of your organization&apos;s
          usage and products. Click the buttons below to manage your seats or
          purchase more.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Button size="lg" className="w-full sm:w-auto" asChild>
            <Link href="/dashboard/seats">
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
            <Link href="https://arjancodes.com/teams" target="_blank">
              <ShoppingCart className="mr-2 size-4" />
              Purchase seats
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
