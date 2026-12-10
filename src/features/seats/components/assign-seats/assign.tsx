"use client";
import type { Learner } from "@prisma/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useFormState, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { assignSeatAction } from "@/features/seats/actions";
import { partialFailureMessage } from "@/features/seats/components/outcome-message";
import { UndoWindowNote } from "@/features/seats/components/seat-access";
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

  const { errors, isSubmitting } = useFormState({ control: form.control });
  const watchedSeats = useWatch({ control: form.control, name: "seats" });
  const selectedLearners = (watchedSeats ?? [])
    .map((seat) => seat.name)
    .filter(Boolean);

  useEffect(() => {
    if (errors.seats?.root) {
      toast.error(errors.seats?.root.message);
    }
  }, [errors.seats?.root]);

  return (
    <Form {...form}>
      <form noValidate className="w-full" onSubmit={onSubmit}>
        <div className="grid gap-3">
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
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-fit"
            onClick={() => fieldArray.append({ name: "", email: "" })}
            disabled={disabled}
            id="seat-step5"
          >
            <PlusIcon className="mr-2 size-4" />
            Add learner
          </Button>
        </div>

        <div className="mt-8 mb-2 flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            disabled={disabled || isExecuting || isSubmitting}
            id="seat-step6"
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            {fieldArray.fields.length > 1
              ? `Assign ${fieldArray.fields.length} seats`
              : "Assign seat"}
          </Button>
          <UndoWindowNote />
        </div>
      </form>
    </Form>
  );
};
