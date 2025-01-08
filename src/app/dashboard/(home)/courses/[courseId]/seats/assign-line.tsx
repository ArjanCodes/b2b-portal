"use client";

import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Learner } from "@prisma/client";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import { LearnerComboboxInput } from "./combobox";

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
  selectedLearners: string[];
};

export const AssignLine = (props: Props) => {
  const { index, form, disabled, learners, fieldArray, selectedLearners } =
    props;

  const ref = useRef<HTMLInputElement>(null);

  const params = useParams<{ courseId: string }>();

  useEffect(() => {
    const learner = learners?.find(
      (learner) => learner.name === form.watch(`seats.${index}.name`),
    );
    form.setValue(`seats.${index}.email`, learner?.email || "");
  }, [form.watch(`seats.${index}.name`)]);

  return (
    <div
      className="flex items-end gap-4"
      id={index === 0 ? "seat-step4" : undefined}
    >
      <FormField
        control={form.control}
        name={`seats.${index}.name`}
        disabled={disabled}
        render={({ field }) => (
          <FormItem className="w-full">
            <FormControl>
              <LearnerComboboxInput
                {...field}
                learners={(learners || []).filter(
                  (learner) =>
                    !selectedLearners.includes(learner.name) ||
                    learner.name === field.value,
                )}
                className="w-full"
                placeholder="Name"
                onCreateNew={() => {
                  form.setValue(`seats.${index}.email`, "");
                  ref.current?.focus();
                }}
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
            className={cn(
              "w-full",
              index === fieldArray.fields.length - 1 ? "" : "mr-24",
            )}
          >
            <FormControl>
              <Input
                type="email"
                placeholder="Email address"
                required
                {...field}
                ref={ref}
              />
            </FormControl>
          </FormItem>
        )}
      />
      {index === fieldArray.fields.length - 1 ? (
        <div className="flex gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() =>
              fieldArray.append({
                name: "",
                email: "",
                courseId: params.courseId,
              })
            }
            disabled={disabled}
            id={index === 0 ? "seat-step5" : undefined}
          >
            <PlusIcon className="size-4" />
          </Button>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => fieldArray.remove(index)}
            className={fieldArray.fields.length === 1 ? "invisible" : ""}
            disabled={fieldArray.fields.length === 1}
          >
            <Trash2Icon className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
};
