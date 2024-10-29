import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import { searchCourses } from "@/lib/crud/courses";
import { searchSeats } from "@/lib/crud/seats";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export const LatestSeatsTable = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    return null;
  }

  const latestSeats = await searchSeats(
    {
      organizationId: user.organizationId,
      assignedAt: {
        not: null,
      },
    },
    {
      take: 5,
      orderBy: {
        assignedAt: "desc",
      },
    },
  );

  if (!latestSeats) {
    return null;
  }

  const courseIds = new Set(latestSeats.map((seat) => seat.courseId));

  const courses = await searchCourses({
    id: {
      in: [...courseIds],
    },
  });

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:gap-0">
        <div className="grid gap-2">
          <CardTitle>Latest seats</CardTitle>
        </div>
        <Button asChild className="gap-1 md:ml-auto" variant="default">
          <Link href={`/dashboard/organization/seats`}>
            View All
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Course</TableHead>
              <TableHead className="hidden md:table-cell">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {latestSeats.length === 0 && (
              <TableRow className="h-16">
                <TableCell colSpan={3} className="text-center">
                  No data available.
                </TableCell>
              </TableRow>
            )}

            {latestSeats.map((seat) => (
              <TableRow key={seat.id}>
                <TableCell>
                  <div className="font-medium">{seat.name}</div>
                  <div className="hidden text-sm text-muted-foreground md:inline">
                    {seat.email}
                  </div>
                </TableCell>
                <TableCell>
                  {courses.find((course) => course.id === seat.courseId)!.name}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {new Date(seat.assignedAt!).toLocaleDateString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
