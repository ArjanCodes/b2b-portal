"use client";

import { ComboboxInput } from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Learner } from "@prisma/client";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";

type Props = {
  index: number;
  form: UseFormReturn<
    {
      seats: {
        name: string;
        email: string;
        courseId: string;
      }[];
    },
    any,
    undefined
  >;
  disabled?: boolean;
  learners?: Learner[];
  fieldArray: UseFieldArrayReturn<
    {
      seats: {
        name: string;
        email: string;
        courseId: string;
      }[];
    },
    "seats",
    "id"
  >;
};

export const AssignLine = (props: Props) => {
  const { index, form, disabled, learners, fieldArray } = props;

  const { append, remove, fields } = fieldArray;

  const params = useParams<{ courseId: string }>();

  useEffect(() => {
    const learner = learners?.find(
      (learner) => learner.name === form.watch(`seats.${index}.name`),
    );
    if (learner) {
      form.setValue(`seats.${index}.email`, learner.email);
    }
  }, [form.watch(`seats.${index}.name`)]);

  return (
    <div className="flex items-end gap-4">
      <FormField
        control={form.control}
        name={`seats.${index}.name`}
        disabled={disabled}
        render={({ field }) => (
          <FormItem className="w-full">
            <FormControl>
              <ComboboxInput
                {...field}
                options={
                  learners?.map((learner) => ({
                    value: learner.name,
                    label: learner.name,
                  })) || []
                }
                className="w-full"
                placeholder="Name"
              />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name={`seats.${index}.email`}
        disabled={disabled}
        render={({ field }) => (
          <FormItem
            className={cn("w-full", index === fields.length - 1 ? "" : "mr-24")}
          >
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
      {index === fields.length - 1 ? (
        <div className="flex gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() =>
              append({ name: "", email: "", courseId: params.courseId })
            }
            disabled={disabled}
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
  );
};
