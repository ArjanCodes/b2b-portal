"use client";

import { z } from "zod";

import { updateCoursesVisibilityAction } from "@/features/courses/actions";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { useActionForm } from "@/hooks/use-action-form";
import { Loader2Icon } from "lucide-react";

const coursesFormSchema = z.object({
  courses: z.array(
    z.object({
      id: z.string(),
      visible: z.boolean(),
    }),
  ),
});

type Props = {
  courses: {
    id: string;
    title: string;
    description: string;
    visible: boolean;
  }[];
};

export function CoursesForm(props: Props) {
  const { courses } = props;

  const {
    form,
    onSubmit,
    isExecuting: isPending,
  } = useActionForm(coursesFormSchema, updateCoursesVisibilityAction, {
    defaultValues: {
      courses: courses.map((c) => ({
        id: c.id,
        visible: c.visible,
      })),
    },
    successMessage: "Course visibility updated successfully",
    errorMessage: "Failed to update course visibility",
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-8">
        <div>
          <div className="space-y-4">
            {courses.map((course, index) => (
              <FormField
                key={course.id}
                control={form.control}
                name={`courses.${index}.visible`}
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {course.title}
                      </FormLabel>
                      <FormDescription>{course.description}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ))}
          </div>
        </div>

        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
          Update course visibility
        </Button>
      </form>
    </Form>
  );
}
