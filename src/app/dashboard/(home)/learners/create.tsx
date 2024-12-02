"use client";
import { createLearnerAction } from "@/actions/learner";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  MultiSelectCombobox,
  Option,
} from "@/components/ui/multi-select-combobox";
import { createLearnerActionSchema } from "@/validations/learner";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import React, { useCallback, useEffect, useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  courses: {
    name: string;
    id: string;
    seats: {
      id: string;
      learnerId: string | null;
      organizationId: string;
      courseId: string;
      assignedAt: Date | null;
    }[];
  }[];
};

export const AddLearnersManual = React.memo(function AddLearnersManual(
  props: Props,
) {
  const { courses } = props;

  const form = useForm<z.infer<typeof createLearnerActionSchema>>({
    resolver: zodResolver(createLearnerActionSchema),
    defaultValues: {
      learners: [{ name: "", email: "", courseIds: [] }],
    },
    mode: "onChange",
  });

  const { fields, append, remove } = useFieldArray({
    name: "learners",
    control: form.control,
  });

  const { executeAsync, isExecuting } = useAction(createLearnerAction, {
    onSuccess: () => {
      toast.success("Learner(s) created successfully.");
      form.reset();
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to create learner(s).");
    },
  });

  const onSubmit = useCallback(
    async (values: z.infer<typeof createLearnerActionSchema>) => {
      await executeAsync(values);
    },
    [executeAsync],
  );

  const courseOptions = useMemo(() => {
    return courses.map((course) => ({
      label: course.name,
      value: course.id,
      badgeText: course.name,
      availableSeats: course.seats.length,
    }));
  }, [courses]);

  // Watch all learners' courseIds
  const allCourseIds = useWatch({
    control: form.control,
    name: "learners",
    defaultValue: [],
  });

  // Calculate the number of seats taken for each course
  const seatsTaken = useMemo(() => {
    return allCourseIds.reduce(
      (acc, learner) => {
        learner.courseIds.forEach((courseId) => {
          acc[courseId] = (acc[courseId] || 0) + 1;
        });
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [allCourseIds]);

  const filterCourseOptions = useCallback(
    (option: Option) => {
      const takenSeats = seatsTaken[option.value] || 0;
      return (option as any).availableSeats > takenSeats;
    },
    [seatsTaken],
  );

  useEffect(() => {
    if (form.formState.errors.learners?.root) {
      toast.error(form.formState.errors.learners?.root.message);
    }
  }, [form.formState.errors.learners?.root]);

  const renderFormFields = useCallback(() => {
    return fields.map((field, index) => (
      <div className="flex items-center gap-4" key={field.id}>
        <div className="grid flex-grow grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name={`learners.${index}.name`}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input placeholder="Full name" className="h-10" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`learners.${index}.email`}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="Email address"
                    required
                    className="h-10"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`learners.${index}.courseIds`}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <MultiSelectCombobox
                    placeholder="Select courses"
                    options={courseOptions}
                    selected={field.value}
                    onChange={field.onChange}
                    filterFn={filterCourseOptions}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <div className="ml-2 flex gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => remove(index)}
            className={index === 0 || fields.length === 1 ? "invisible" : ""}
            disabled={fields.length === 1}
          >
            <Trash2Icon className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className={index === fields.length - 1 ? "" : "invisible"}
            disabled={
              !form.formState.isValid &&
              !form.formState.dirtyFields[`learners.${index - 1}`]
            }
            onClick={() => append({ name: "", email: "", courseIds: [] })}
          >
            <PlusIcon className="size-4" />
          </Button>
        </div>
      </div>
    ));
  }, [
    fields,
    form.control,
    courseOptions,
    filterCourseOptions,
    remove,
    append,
  ]);

  return (
    <Form {...form}>
      <form className="w-full" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-4">
          {renderFormFields()}
          <div className="my-2">
            <Button
              type="submit"
              disabled={
                isExecuting ||
                form.formState.isSubmitting ||
                !form.formState.isValid
              }
            >
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              Submit
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
});
