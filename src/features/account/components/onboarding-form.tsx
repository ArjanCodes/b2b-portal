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
        // completedOnboardingTours: completedOnboardingTours,
      },
      successMessage: "Onboarding settings updated",
      errorMessage: "Failed to update onboarding settings",
      onSuccess: ({ form }) => form.clearErrors(),
    },
  );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit}>
        <FormField
          control={form.control}
          name="isOnboardingEnabled"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Enable Onboarding</FormLabel>
                <FormDescription>
                  Turn on/off all onboarding features
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
        {/* <Separator className="my-4" />
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Onboarding Tours</h3>
          <p className="pb-2 text-sm text-muted-foreground">
            Toggle switches to enable or disable specific tours. Tours you've
            already completed are automatically disabled. You can re-enable them
            to take the tour again.
          </p>
          {Object.values(OnboardingTour).map((tour, index) => (
            <FormField
              key={index}
              control={form.control}
              name="completedOnboardingTours"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base capitalize">
                      {tour.toLowerCase()} Tour
                    </FormLabel>
                  </div>
                  <FormControl>
                    <Switch
                      checked={!field.value.includes(tour)}
                      onCheckedChange={(checked) => {
                        const updatedTours = checked
                          ? field.value.filter((t) => t !== tour)
                          : [...field.value, tour];
                        field.onChange(updatedTours);
                      }}
                      disabled={!onboardingEnabled}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          ))}
        </div> */}
        <Button type="submit" className="mt-8" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save Settings
        </Button>
      </form>
    </Form>
  );
};
