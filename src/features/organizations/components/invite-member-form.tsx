"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { inviteMemberSchema } from "@/features/organizations/schema";

type Props = {
  form: UseFormReturn<z.infer<typeof inviteMemberSchema>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export const InviteMemberForm = (props: Props) => {
  const { form, onSubmit } = props;

  return (
    <Form {...form}>
      <form noValidate id="invite-member-form" onSubmit={onSubmit}>
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="John Doe" />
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
                  <Input
                    {...field}
                    type="email"
                    placeholder="info@example.com"
                  />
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
