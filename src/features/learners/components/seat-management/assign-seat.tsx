"use client";

import { assignSeatToLearnerAction } from "@/features/learners/actions";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assignSeatToLearnerSchema } from "@/features/learners/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { Loader2 } from "lucide-react";

type Props = {
  availableCourses: {
    id: string;
    name: string;
    availableSeats: number;
  }[];
  learnerId: string;
};

export const AssignSeat = (props: Props) => {
  const { availableCourses, learnerId } = props;

  const {
    form,
    onSubmit,
    isExecuting: isAssigning,
  } = useActionForm(assignSeatToLearnerSchema, assignSeatToLearnerAction, {
    defaultValues: {
      learnerId,
      courseId: "",
    },
    successMessage: "Seat assigned successfully",
    errorMessage: "Failed to assign seat",
    onSuccess: ({ form }) => form.reset({ learnerId, courseId: "" }),
  });

  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        className="flex flex-col items-start gap-4"
      >
        <FormField
          control={form.control}
          name="courseId"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>Course</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a course" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {availableCourses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name} ({course.availableSeats} seat(s) available)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isAssigning || !form.watch("courseId")}>
          {isAssigning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Assign seat
        </Button>
      </form>
    </Form>
  );
};
