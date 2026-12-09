"use client";
import { Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import React, { useCallback, useEffect, useMemo } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { createLearnerAction } from "@/features/learners/actions";
import { createLearnerActionSchema } from "@/features/learners/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { MultiSelect } from "./multi-select";

type Props = {
  courses: {
    name: string;
    id: string;
    availableSeats: number;
  }[];
  disabled?: boolean;
};

export const AddLearnersManual = React.memo(function AddLearnersManual(
  props: Props,
) {
  const { courses, disabled } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    createLearnerActionSchema,
    createLearnerAction,
    {
      mode: "onChange",
      defaultValues: {
        learners: [{ name: "", email: "", courseIds: [] }],
      },
      successMessage: "Learner(s) created successfully.",
      errorMessage: "Failed to create learner(s).",
      onSuccess: ({ form }) => form.reset(),
    },
  );

  const { fields, append, remove } = useFieldArray({
    name: "learners",
    control: form.control,
  });

  const courseOptions = useMemo(() => {
    return courses.map((course) => ({
      label: course.name,
      value: course.id,
    }));
  }, [courses]);

  const availabilityByCourse = useMemo(() => {
    return courses.reduce(
      (acc, course) => {
        acc[course.id] = course.availableSeats;
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [courses]);

  const watchedLearners = useWatch({
    control: form.control,
    name: "learners",
    defaultValue: [],
  });

  const seatsTaken = useMemo(() => {
    return watchedLearners.reduce(
      (acc, learner) => {
        learner.courseIds?.forEach((courseId) => {
          acc[courseId] = (acc[courseId] || 0) + 1;
        });
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [watchedLearners]);

  const optionsForRow = useCallback(
    (rowCourseIds: string[]) => {
      return courseOptions
        .filter((option) => {
          const capacity = availabilityByCourse[option.value] ?? 0;
          const taken = seatsTaken[option.value] ?? 0;
          return taken < capacity || rowCourseIds.includes(option.value);
        })
        .map((option) => {
          const capacity = availabilityByCourse[option.value] ?? 0;
          const taken = seatsTaken[option.value] ?? 0;
          const remaining = Math.max(capacity - taken, 0);
          return {
            ...option,
            badge: (
              <Badge variant="secondary" className="font-normal">
                {remaining} left
              </Badge>
            ),
          };
        });
    },
    [courseOptions, availabilityByCourse, seatsTaken],
  );

  useEffect(() => {
    if (form.formState.errors.learners?.root) {
      toast.error(form.formState.errors.learners?.root.message);
    }
  }, [form.formState.errors.learners?.root]);

  const renderFormFields = useCallback(() => {
    return fields.map((field, index) => (
      <div
        className="flex items-start gap-2 sm:gap-4"
        key={field.id}
        id={index === 0 ? "learner-step3" : undefined}
      >
        <div className="grid min-w-0 grow grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4">
          <FormField
            control={form.control}
            name={`learners.${index}.name`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Full name</FormLabel>
                <FormControl>
                  <Input placeholder="Full name" className="h-10" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`learners.${index}.email`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Email address</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="Email address"
                    className="h-10"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`learners.${index}.courseIds`}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <MultiSelect
                    aria-label="Courses"
                    options={optionsForRow(field.value)}
                    selected={field.value}
                    onChange={field.onChange}
                    className="h-10"
                    disabled={disabled}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-1 pt-0.5 sm:ml-2 sm:gap-2">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Remove learner row"
            onClick={() => remove(index)}
            className={index === 0 || fields.length === 1 ? "invisible" : ""}
            disabled={fields.length === 1}
          >
            <Trash2Icon className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Add learner row"
            className={index === fields.length - 1 ? "" : "invisible"}
            disabled={
              !form.formState.isValid &&
              !form.formState.dirtyFields.learners?.[index - 1]
            }
            onClick={() => append({ name: "", email: "", courseIds: [] })}
            id={index === 0 ? "learner-step4" : undefined}
          >
            <PlusIcon className="size-4" />
          </Button>
        </div>
      </div>
    ));
  }, [
    fields,
    form.control,
    form.formState.isValid,
    form.formState.dirtyFields.learners,
    optionsForRow,
    disabled,
    remove,
    append,
  ]);

  return (
    <Form {...form}>
      <form noValidate className="w-full" onSubmit={onSubmit}>
        <div className="grid gap-4">
          {renderFormFields()}
          <div className="my-2">
            <Button
              type="submit"
              disabled={isExecuting || form.formState.isSubmitting}
              id="learner-step5"
            >
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : (
                <PlusIcon className="mr-2 size-4" />
              )}
              {fields.length > 1 ? "Add learners" : "Add learner"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
});
