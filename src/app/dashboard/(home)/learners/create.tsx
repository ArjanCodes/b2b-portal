"use client";
import { createLearnerAction } from "@/actions/learner";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { cn } from "@/lib/utils";
import { createLearnerActionSchema } from "@/validations/learner";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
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

export const AddLearnersManual = (props: Props) => {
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

  async function onSubmit(values: z.infer<typeof createLearnerActionSchema>) {
    await executeAsync(values);
  }

  useEffect(() => {
    if (form.formState.errors.learners?.root) {
      toast.error(form.formState.errors.learners?.root.message);
    }
  }, [form.formState.errors.learners?.root]);

  return (
    <Form {...form}>
      <form className="w-full" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-4">
          {fields.map((field, index) => (
            <div className="flex items-end gap-4" key={field.id}>
              <FormField
                control={form.control}
                name={`learners.${index}.name`}
                render={({ field }) => (
                  <FormItem className="w-full">
                    <FormControl>
                      <Input placeholder="Full name" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`learners.${index}.email`}
                render={({ field }) => (
                  <FormItem className="w-full">
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Email address"
                        required
                        {...field}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`learners.${index}.courseIds`}
                disabled={courses.length === 0}
                render={({ field }) => (
                  <FormItem
                    className={cn(
                      "w-full",
                      index === fields.length - 1 ? "" : "mr-24",
                    )}
                  >
                    <FormControl>
                      <MultiSelectCombobox
                        placeholder="Select courses"
                        options={(courses || []).map((course) => ({
                          label: course.name,
                          value: course.id,
                        }))}
                        selected={field.value}
                        onChange={field.onChange}
                      />
                      {/* <MultiSelectCombobox
                        placeholder="Select courses"
                        options={(courses || []).map((course) => ({
                          label: course.name,
                          value: course.id,
                        }))}
                        selected={field.value}
                        onChange={field.onChange}
                      /> */}
                    </FormControl>
                  </FormItem>
                )}
              />

              {index === fields.length - 1 ? (
                <div className="flex gap-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      append({ name: "", email: "", courseIds: [] })
                    }
                  >
                    <PlusIcon className="size-4" />
                  </Button>

                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => remove(index)}
                    className={fields.length === 1 ? "invisible" : ""}
                    disabled={fields.length === 1}
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}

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
};
