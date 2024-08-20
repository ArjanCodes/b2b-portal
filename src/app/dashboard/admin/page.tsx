import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { AddOrganization } from "./add-organization";
import { Organizations } from "./organizations";

export default async function Page({
  searchParams,
}: {
  searchParams?: {
    organization?: string;
  };
}) {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organizations = await prisma.organization.findMany();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">System admin</h1>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Organizations</CardTitle>
            <CardDescription>
              You can view and manage organizations here. By clicking on an
              organization, you can view and manage users within that
              organization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Organizations />
          </CardContent>
          <CardFooter>
            <AddOrganization />
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
