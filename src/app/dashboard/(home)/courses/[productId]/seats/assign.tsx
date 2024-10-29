"use client";
import { assignSeatAction } from "@/actions/seats";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { assignSeatActionSchema } from "@/validations/seats";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  productId: string;
  disabled?: boolean;
};

export const AssignSeat = (props: Props) => {
  const { productId, disabled } = props;

  const boundAssignSeatAction = assignSeatAction.bind(null, productId);

  const form = useForm<z.infer<typeof assignSeatActionSchema>>({
    resolver: zodResolver(assignSeatActionSchema),
    defaultValues: {
      seats: [{ name: "", email: "" }],
    },
    mode: "onChange",
  });

  const { fields, append, remove } = useFieldArray({
    name: "seats",
    control: form.control,
  });

  const { executeAsync, isExecuting } = useAction(boundAssignSeatAction, {
    onSuccess: () => {
      toast.success("Seat(s) assigned successfully.");
      form.reset();
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to assign seat(s).",
      );
      return Promise.reject();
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

  return (
    <Form {...form}>
      <form className="w-full" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-4">
          {fields.map((field, index) => (
            <div className="flex items-end gap-4" key={field.id}>
              <FormField
                control={form.control}
                name={`seats.${index}.name`}
                disabled={disabled}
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
                name={`seats.${index}.email`}
                disabled={disabled}
                render={({ field }) => (
                  <FormItem
                    className={cn(
                      "w-full",
                      index === fields.length - 1 ? "" : "mr-24",
                    )}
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
                    onClick={() => append({ name: "", email: "" })}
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
