import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrganizationsDropdown } from "./organizations-dropdown";
import { Users } from "./users";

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
            <CardTitle>Users</CardTitle>
            <CardDescription>View and manage users.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <OrganizationsDropdown organizations={organizations} />

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden md:block">Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <Suspense
                    key={searchParams?.organization}
                    fallback={
                      <>
                        {Array.from({ length: 5 }).map((_, index) => (
                          <TableRow key={`row_${index}`}>
                            {Array.from({ length: 4 }).map((_, index) => (
                              <TableCell key={`cell_${index}`}>
                                <Skeleton className="h-12 w-full" />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </>
                    }
                  >
                    <Users organizationId={searchParams?.organization || ""} />
                  </Suspense>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
