"use client";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { acceptInvitationAction } from "./action";
import { acceptInvitationSchema } from "./validation";

export function OTP() {
  const router = useRouter();
  const params = useParams();

  const { executeAsync, isExecuting } = useAction(acceptInvitationAction, {
    onSuccess: () => {},
    onError: ({ error }) => {
      toast.error(
        error.serverError ||
          error.fetchError ||
          "Something went wrong, please try again.",
      );
    },
  });

  const form = useForm<z.infer<typeof acceptInvitationSchema>>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: {
      code: "",
      invitationId: params.invitationId as string,
    },
  });

  async function onSubmit(data: z.infer<typeof acceptInvitationSchema>) {
    await executeAsync({
      invitationId: params.invitationId as string,
      code: data.code,
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>One-Time Password</FormLabel>
              <FormControl>
                <InputOTP maxLength={6} {...field}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} className="size-16 text-xl" />
                    <InputOTPSlot index={1} className="size-16 text-xl" />
                    <InputOTPSlot index={2} className="size-16 text-xl" />
                    <InputOTPSlot index={3} className="size-16 text-xl" />
                    <InputOTPSlot index={4} className="size-16 text-xl" />
                    <InputOTPSlot index={5} className="size-16 text-xl" />
                  </InputOTPGroup>
                </InputOTP>
              </FormControl>
              <FormDescription>
                Please enter the one-time password sent to your phone.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" size="lg">
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Submit
        </Button>
      </form>
    </Form>
  );
}
