"use client";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { inviteMemberSchema } from "@/validations/organization/members";
import { UseFormReturn } from "react-hook-form";
import { z } from "zod";

type Props = {
  form: UseFormReturn<z.infer<typeof inviteMemberSchema>>;
  executeAsync: (values: z.infer<typeof inviteMemberSchema>) => any;
};

export const InviteMemberForm = (props: Props) => {
  const { form, executeAsync } = props;

  async function onSubmit(values: z.infer<typeof inviteMemberSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form id="invite-member-form" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="John Doe" required />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="info@example.com" required />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </form>
    </Form>
  );
};
