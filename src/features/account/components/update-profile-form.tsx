"use client";

import { Edit2Icon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useFormState } from "react-hook-form";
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
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { updateUserAction } from "@/features/account/actions";
import { updateUserSchema } from "@/features/account/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  name: string;
  email: string;
};

export const UpdateProfileForm = (props: Props) => {
  const { name, email } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    updateUserSchema,
    updateUserAction,
    {
      mode: "onChange",
      defaultValues: { name },
      successMessage: "Account information updated",
      errorMessage: "Failed to update account",
      onSuccess: ({ form }) => form.clearErrors(),
      onSettled: ({ input, form }) => form.reset(input),
    },
  );

  const { isDirty, isValid } = useFormState({ control: form.control });
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="max-w-160 space-y-8">
        <div className="grid grid-cols-1 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input placeholder="Jane Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <div className="flex gap-2">
              <Input id="email" defaultValue={email} disabled />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <Link
                        href="/dashboard/profile/change-email"
                        aria-label="Change email"
                      >
                        <Edit2Icon className="size-4" />
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Change email</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>
        <Button type="submit" disabled={isExecuting || !isDirty || !isValid}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save changes
        </Button>
      </form>
    </Form>
  );
};
