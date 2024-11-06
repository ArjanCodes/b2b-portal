"use client";
import { assignSeatAction } from "@/actions/seat";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { assignSeatActionSchema } from "@/validations/seat";
import { zodResolver } from "@hookform/resolvers/zod";
import { Learner } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AssignLine } from "./assign-line";

type Props = {
  courseId: string;
  disabled?: boolean;
  learners?: Learner[];
};

export const AssignSeats = (props: Props) => {
  const { courseId, disabled, learners } = props;

  const form = useForm<z.infer<typeof assignSeatActionSchema>>({
    resolver: zodResolver(assignSeatActionSchema),
    defaultValues: {
      seats: [{ name: "", email: "", courseId }],
    },
    mode: "onChange",
  });

  const [selectedLearners, setSelectedLearners] = useState<string[]>([]);

  const fieldArray = useFieldArray({
    name: "seats",
    control: form.control,
  });

  const { executeAsync, isExecuting } = useAction(assignSeatAction, {
    onSuccess: () => {
      toast.success("Seat(s) assigned successfully.");
      form.reset();
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to assign seat(s).",
      );
    },
  });

  async function onSubmit(values: z.infer<typeof assignSeatActionSchema>) {
    await executeAsync(values);
  }

  useEffect(() => {
    if (form.formState.errors.seats?.root) {
      toast.error(form.formState.errors.seats?.root.message);
    }
  }, [form.formState.errors.seats?.root]);

  useEffect(() => {
    const selected = form
      .watch("seats")
      .map((seat) => seat.name)
      .filter(Boolean);
    setSelectedLearners(selected);
  }, [form.watch("seats")]);

  return (
    <Form {...form}>
      <form className="w-full" onSubmit={form.handleSubmit(onSubmit)}>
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

          <div className="my-2">
            <Button
              type="submit"
              disabled={
                disabled ||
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
