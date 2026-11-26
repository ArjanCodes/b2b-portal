"use client";

import type { Learner } from "@prisma/client";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  type UseFieldArrayReturn,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { AssignSeatActionInput } from "@/features/seats/schema";
import { LearnerComboboxInput } from "./combobox";

type Props = {
  index: number;
  form: UseFormReturn<AssignSeatActionInput>;
  disabled?: boolean;
  learners?: Learner[];
  fieldArray: UseFieldArrayReturn<AssignSeatActionInput, "seats", "id">;
  selectedLearners: string[];
};

export const AssignLine = (props: Props) => {
  const { index, form, disabled, learners, fieldArray, selectedLearners } =
    props;

  const ref = useRef<HTMLInputElement>(null);

  const watchedName = useWatch({
    control: form.control,
    name: `seats.${index}.name`,
  });

  useEffect(() => {
    const learner = learners?.find((learner) => learner.name === watchedName);
    form.setValue(`seats.${index}.email`, learner?.email || "");
  }, [watchedName, learners, index, form]);

  return (
    <div
      className="flex items-start gap-2 sm:gap-4"
      id={index === 0 ? "seat-step4" : undefined}
    >
      <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:gap-4">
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
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`seats.${index}.email`}
          disabled={disabled}
          render={({ field }) => (
            <FormItem className="w-full">
              <FormControl>
                <Input
                  type="email"
                  placeholder="Email address"
                  {...field}
                  ref={ref}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      {index === fieldArray.fields.length - 1 ? (
        <div className="flex shrink-0 gap-1 sm:gap-2">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Add seat row"
            onClick={() =>
              fieldArray.append({
                name: "",
                email: "",
              })
            }
            disabled={disabled}
            id={index === 0 ? "seat-step5" : undefined}
          >
            <PlusIcon className="size-4" />
          </Button>

          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Remove seat row"
            onClick={() => fieldArray.remove(index)}
            className={fieldArray.fields.length === 1 ? "invisible" : ""}
            disabled={fieldArray.fields.length === 1}
          >
            <Trash2Icon className="size-4" />
          </Button>
        </div>
      ) : (
        <div className="w-[76px] shrink-0 sm:w-[88px]" />
      )}
    </div>
  );
};
