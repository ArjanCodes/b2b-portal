"use client";

import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { updateOnboardingSettingsAction } from "@/features/onboarding/actions";

interface Props {
  isOnboardingEnabled: boolean;
}

export const OnboardingForm = (props: Props) => {
  const [enabled, setEnabled] = useState(props.isOnboardingEnabled);

  const { execute, isExecuting } = useAction(updateOnboardingSettingsAction, {
    onSuccess: () => toast.success("Onboarding settings updated"),
    onError: ({ input }) => {
      setEnabled(!input.isOnboardingEnabled);
      toast.error("Failed to update onboarding settings");
    },
  });

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor="enable-onboarding" className="text-sm font-medium">
          Enable onboarding
        </Label>
        <p className="text-[0.8rem] text-muted-foreground">
          Turn on/off all onboarding features
        </p>
      </div>
      <Switch
        id="enable-onboarding"
        checked={enabled}
        disabled={isExecuting}
        onCheckedChange={(checked) => {
          setEnabled(checked);
          execute({ isOnboardingEnabled: checked });
        }}
      />
    </div>
  );
};
