"use client";

import { assignSeatToLearnerAction } from "@/features/learners/actions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { assignSeatToLearnerSchema } from "@/features/learners/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AssignSeat } from "./assign-seat";
import { SeatsTable } from "./seats-table";

type SeatsManagementProps = {
  learnerId: string;
  availableCourses: {
    id: string;
    name: string;
    availableSeats: number;
  }[];
  currentSeats: {
    id: string;
    course: {
      id: string;
      name: string;
    };
    assignedAt: Date;
  }[];
};

export function SeatsManagement({
  learnerId,
  availableCourses,
  currentSeats,
}: SeatsManagementProps) {
  const form = useForm<z.infer<typeof assignSeatToLearnerSchema>>({
    resolver: zodResolver(assignSeatToLearnerSchema),
    defaultValues: {
      learnerId,
      courseId: "",
    },
  });

  const { execute: assignSeat, isExecuting: isAssigning } = useAction(
    assignSeatToLearnerAction,
    {
      onSuccess: () => {
        toast.success("Seat assigned successfully");
        form.reset({
          learnerId,
          courseId: "",
        });
      },
      onError: ({ error }) => {
        toast.error(error.serverError || "Failed to assign seat");
      },
    },
  );

  const onSubmitAssignment = (
    values: z.infer<typeof assignSeatToLearnerSchema>,
  ) => {
    assignSeat(values);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seats Management</CardTitle>
        <CardDescription>
          Assign seats to courses and manage current seat assignments
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-md border border-muted p-4">
          <div className="mb-4 flex items-center gap-2">
            <h3 className="text-base font-semibold">Assign new seat</h3>
          </div>

          {availableCourses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No courses with available seats found.
            </p>
          ) : (
            <AssignSeat
              availableCourses={availableCourses}
              learnerId={learnerId}
            />
          )}
        </div>

        <Separator />

        <div>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold">
              Assigned Seats ({currentSeats.length})
            </h3>
          </div>

          {currentSeats.length === 0 ? (
            <div className="py-8 text-center">
              <BookOpen className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
              <p className="text-sm font-medium">No seats assigned</p>
            </div>
          ) : (
            <SeatsTable seats={currentSeats} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
