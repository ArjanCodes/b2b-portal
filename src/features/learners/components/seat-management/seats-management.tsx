"use client";

import { BookOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AssignSeat } from "./assign-seat";
import { type LearnerSeat, SeatsTable } from "./seats-table";

type SeatsManagementProps = {
  learnerId: string;
  learnerName: string;
  availableCourses: {
    id: string;
    name: string;
    availableSeats: number;
    learnerAlreadyHasSeat: boolean;
  }[];
  currentSeats: LearnerSeat[];
};

export function SeatsManagement({
  learnerId,
  learnerName,
  availableCourses,
  currentSeats,
}: SeatsManagementProps) {
  const assignableCourses = availableCourses.filter(
    (course) => !course.learnerAlreadyHasSeat,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seats</CardTitle>
        <CardDescription>
          A seat gives this learner access to a course and cannot be
          transferred.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {assignableCourses.length > 0 ? (
          <AssignSeat
            availableCourses={assignableCourses}
            learnerId={learnerId}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {availableCourses.length === 0
              ? "No open seats to assign. Order seats from the courses page."
              : "This learner already has a seat in every course with open seats."}
          </p>
        )}

        {currentSeats.length === 0 ? (
          <div className="py-8 text-center">
            <BookOpen className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="text-sm font-medium">No seats assigned</p>
          </div>
        ) : (
          <SeatsTable learnerName={learnerName} seats={currentSeats} />
        )}
      </CardContent>
    </Card>
  );
}
