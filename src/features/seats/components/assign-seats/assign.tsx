"use client";
import type { Learner } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { assignSeatAction } from "@/features/seats/actions";
import { UndoWindowNote } from "@/features/seats/components/assignment-status";
import { partialFailureMessage } from "@/features/seats/components/outcome-message";
import { assignSeatActionSchema } from "@/features/seats/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { AssignLine } from "./assign-line";

type Props = {
  courseId: string;
  disabled?: boolean;
  learners?: Learner[];
};

export const AssignSeats = (props: Props) => {
  const { courseId, disabled, learners } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    assignSeatActionSchema,
    assignSeatAction,
    {
      mode: "onChange",
      defaultValues: {
        seats: [{ name: "", email: "" }],
        courseId,
      },
      errorMessage: "Failed to assign seat(s).",
      // The action reports per-learner outcomes, and a batch in which some
      // grants failed must not read as a blanket success, so the toast is
      // derived from them instead of a fixed successMessage.
      onSuccess: ({ data, form }) => {
        const failure = partialFailureMessage(data?.data);

        if (failure) {
          toast.error(failure);
        } else {
          toast.success("Seat(s) assigned successfully.");
        }

        form.reset();
      },
    },
  );

  const fieldArray = useFieldArray({
    name: "seats",
    control: form.control,
  });

  // Derived from the live form value (stable identity via useWatch) — the names
  // already picked, so each row can hide learners chosen in another row.
  const watchedSeats = useWatch({ control: form.control, name: "seats" });
  const selectedLearners = (watchedSeats ?? [])
    .map((seat) => seat.name)
    .filter(Boolean);

  useEffect(() => {
    if (form.formState.errors.seats?.root) {
      toast.error(form.formState.errors.seats?.root.message);
    }
  }, [form.formState.errors.seats?.root]);

  return (
    <Form {...form}>
      <form className="w-full" onSubmit={onSubmit}>
        <div className="grid gap-4">
          {fieldArray?.fields.map((field, index) => (
            <AssignLine
              key={field.id}
              index={index}
              form={form}
              disabled={disabled}
              learners={learners}
              fieldArray={fieldArray}
              selectedLearners={selectedLearners}
            />
          ))}

          <div className="my-2 flex flex-wrap items-center gap-4">
            <Button
              type="submit"
              disabled={disabled || isExecuting || form.formState.isSubmitting}
              id="seat-step6"
            >
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              {fieldArray.fields.length > 1 ? "Assign seats" : "Assign seat"}
            </Button>
            <UndoWindowNote />
          </div>
        </div>
      </form>
    </Form>
  );
};
