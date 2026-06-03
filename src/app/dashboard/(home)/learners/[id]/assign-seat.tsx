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
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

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
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmitAssignment)}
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
