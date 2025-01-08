"use client";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

import { updateOnboardingSettingsAction } from "@/actions/onboarding/update-settings";
import { onboardingSettingsSchema } from "@/validations/onboarding/update-settings";
import { zodResolver } from "@hookform/resolvers/zod";
import { OnboardingTour } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { z } from "zod";

type OnboardingSettingsValues = z.infer<typeof onboardingSettingsSchema>;

interface Props {
  isOnboardingEnabled: boolean;
  completedOnboardingTours: OnboardingTour[];
}

export const OnboardingForm = (props: Props) => {
  const { isOnboardingEnabled, completedOnboardingTours } = props;

  const { executeAsync, isExecuting } = useAction(
    updateOnboardingSettingsAction,
    {
      onError: ({ error }) => {
        toast.error(
          error.serverError || "Failed to update onboarding settings",
        );
      },
      onSuccess: () => {
        toast.success("Onboarding settings updated");
        form.clearErrors();
      },
    },
  );

  const form = useForm<OnboardingSettingsValues>({
    resolver: zodResolver(onboardingSettingsSchema),
    defaultValues: {
      isOnboardingEnabled: isOnboardingEnabled,
      completedOnboardingTours: completedOnboardingTours,
    },
  });

  const onboardingEnabled = form.watch("isOnboardingEnabled");

  async function onSubmit(values: OnboardingSettingsValues) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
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
        <Separator className="my-4" />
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
        </div>
        <Button
          type="submit"
          className="mt-8"
          disabled={
            isExecuting || !form.formState.isDirty || !form.formState.isValid
          }
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save Settings
        </Button>
      </form>
    </Form>
  );
};
