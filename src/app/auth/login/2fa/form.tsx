"use client";
import { verifyTotpAction } from "@/actions/auth/verify-totp";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { verifyTotpSchema } from "@/validations/auth/verify-totp";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

export const VerifyTotpForm = () => {
  const router = useRouter();

  const { executeAsync, isExecuting } = useAction(verifyTotpAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to verify code");
    },
    onSuccess: () => {
      toast.success("Logged in successfully");
      router.push("/dashboard");
    },
  });

  const form = useForm<z.infer<typeof verifyTotpSchema>>({
    resolver: zodResolver(verifyTotpSchema),
    mode: "onChange",
    defaultValues: {
      code: "",
    },
  });

  async function onSubmit(values: z.infer<typeof verifyTotpSchema>) {
    if (values.code.length < 6 || values.code.length > 6) {
      return;
    }
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        onChange={form.handleSubmit(onSubmit)}
        className="grid w-full gap-6"
      >
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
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
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            "Verify code"
          )}
        </Button>
      </form>
    </Form>
  );
};
