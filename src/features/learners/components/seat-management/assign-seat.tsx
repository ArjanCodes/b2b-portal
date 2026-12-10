"use client";

import { Loader2 } from "lucide-react";
import { useWatch } from "react-hook-form";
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
import { assignSeatToLearnerAction } from "@/features/learners/actions";
import { assignSeatToLearnerSchema } from "@/features/learners/schema";
import { UndoWindowNote } from "@/features/seats/components/seat-access";
import { useActionForm } from "@/hooks/use-action-form";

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

  const courseId = useWatch({ control: form.control, name: "courseId" });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-wrap items-center gap-x-4 gap-y-2"
      >
        <FormField
          control={form.control}
          name="courseId"
          render={({ field }) => (
            <FormItem className="w-full space-y-0 sm:w-auto sm:min-w-72">
              <FormLabel className="sr-only">Course</FormLabel>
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

        <Button
          type="submit"
          variant="outline"
          disabled={isAssigning || !courseId}
        >
          {isAssigning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Assign seat
        </Button>
        <UndoWindowNote />
      </form>
    </Form>
  );
};
