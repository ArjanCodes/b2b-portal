"use client";

import { updateUserAction } from "@/actions/user/update";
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
import { updateUserSchema } from "@/validations/user/update";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2Icon, Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  name: string;
  email: string;
};

export const UpdateProfileForm = (props: Props) => {
  const { name, email } = props;

  const { executeAsync, isExecuting } = useAction(updateUserAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to update account",
      );
    },
    onSuccess: () => {
      toast.success("Account information updated");
      form.clearErrors();
    },
    onSettled: ({ input }) => {
      form.reset(input);
    },
  });

  const form = useForm<z.infer<typeof updateUserSchema>>({
    resolver: zodResolver(updateUserSchema),
    mode: "onChange",
    defaultValues: {
      name,
    },
  });

  async function onSubmit(values: z.infer<typeof updateUserSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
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
                      <Link href="/dashboard/settings/change-email">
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
        <Button
          type="submit"
          disabled={
            isExecuting || !form.formState.isDirty || !form.formState.isValid
          }
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save changes
        </Button>
      </form>
    </Form>
  );
};
