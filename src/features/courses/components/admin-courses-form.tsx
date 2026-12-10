"use client";

import { Loader2Icon } from "lucide-react";
import { useFormState } from "react-hook-form";
import { z } from "zod";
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
import { updateCoursesVisibilityAction } from "@/features/courses/actions";
import { useActionForm } from "@/hooks/use-action-form";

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
    onSuccess: ({ input, form }) => form.reset(input),
  });

  const { isDirty } = useFormState({ control: form.control });

  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="grid gap-6">
        <ul className="divide-y border-t">
          {courses.map((course, index) => (
            <li key={course.id}>
              <FormField
                control={form.control}
                name={`courses.${index}.visible`}
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4 px-4 py-3">
                    <div className="grid gap-0.5">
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
            </li>
          ))}
        </ul>

        <Button
          type="submit"
          className="justify-self-start"
          disabled={!isDirty || isPending}
        >
          {isPending && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
          Update course visibility
        </Button>
      </form>
    </Form>
  );
}
