"use client";

import type { OnboardingTour } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { updateOnboardingSettingsAction } from "@/features/onboarding/actions";
import { onboardingSettingsSchema } from "@/features/onboarding/schema";
import { useActionForm } from "@/hooks/use-action-form";

interface Props {
  isOnboardingEnabled: boolean;
  completedOnboardingTours: OnboardingTour[];
}

export const OnboardingForm = (props: Props) => {
  const { isOnboardingEnabled } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    onboardingSettingsSchema,
    updateOnboardingSettingsAction,
    {
      defaultValues: {
        isOnboardingEnabled: isOnboardingEnabled,
      },
      successMessage: "Onboarding settings updated",
      errorMessage: "Failed to update onboarding settings",
      onSuccess: ({ form }) => form.clearErrors(),
    },
  );

  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit}>
        <FormField
          control={form.control}
          name="isOnboardingEnabled"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Enable onboarding</FormLabel>
                <FormDescription>
                  Turn on/off all onboarding features
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  aria-label="Enable onboarding"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <Button type="submit" className="mt-8" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save settings
        </Button>
      </form>
    </Form>
  );
};
