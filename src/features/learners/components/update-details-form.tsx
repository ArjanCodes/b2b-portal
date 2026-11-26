"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { updateLearnerDetailsAction } from "@/features/learners/actions";
import { updateLearnerDetailsSchema } from "@/features/learners/schema";
import { useActionForm } from "@/hooks/use-action-form";

type UpdateDetailsFormProps = {
  learner: {
    id: string;
    name: string;
    email: string;
  };
  hasAssignedSeats?: boolean;
};

export function UpdateDetailsForm({
  learner,
  hasAssignedSeats = false,
}: UpdateDetailsFormProps) {
  const { form, onSubmit, isExecuting } = useActionForm(
    updateLearnerDetailsSchema,
    updateLearnerDetailsAction,
    {
      defaultValues: {
        learnerId: learner.id,
        name: learner.name,
        email: learner.email,
      },
      successMessage: "Learner details updated successfully",
      errorMessage: "Failed to update learner details",
      onSuccess: ({ data, form }) => {
        if (data?.data) {
          form.reset({
            learnerId: data.data.id,
            name: data.data.name,
            email: data.data.email,
          });
        }
      },
    },
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Learner Details</CardTitle>
        <CardDescription>
          Update the learner&apos;s name and email address
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form noValidate onSubmit={onSubmit} className="max-w-160 space-y-4">
            <div className="flex flex-col gap-4 md:flex-row">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter learner name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Enter learner email"
                        disabled={hasAssignedSeats}
                        {...field}
                      />
                    </FormControl>
                    {hasAssignedSeats && (
                      <p className="text-xs text-muted-foreground">
                        Emails cannot be changed while learner has assigned
                        seats to prevent issues with seat assignments.
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Button type="submit" disabled={isExecuting}>
              {isExecuting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
