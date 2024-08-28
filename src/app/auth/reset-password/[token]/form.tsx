"use client";
import { changePasswordAction } from "@/actions/auth/change-password";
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
import { changePasswordSchema } from "@/validations/auth/change-password";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

export const ChangePasswordForm = () => {
  const router = useRouter();

  const params = useParams<{
    token?: string;
  }>();

  const { executeAsync, isExecuting } = useAction(changePasswordAction, {
    onSuccess: () => {
      toast.success("Successfully changed password. Please login.");
      router.push("/auth/login");
    },
    onError: (error) => {
      toast.error(
        error.error.serverError ||
          error.error.fetchError ||
          "Something went wrong requesting the reset link",
      );
    },
  });

  const form = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
      token: params.token || "",
    },
  });

  const onSubmit = async (values: z.infer<typeof changePasswordSchema>) => {
    await executeAsync(values);
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        id="change-password"
      >
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm Password</FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          disabled={isExecuting}
          className="w-full"
          form="change-password"
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Submit
        </Button>
      </form>
    </Form>
  );
};
