"use client";

import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { updateOrganizationStatusAction } from "@/features/organizations/actions/admin";
import type { OrganizationStatusAction } from "@/features/organizations/status";
import { useConfirmAction } from "@/hooks/use-confirm-action";

export const ActivateOrganization = (props: {
  organizationId: string;
  organizationName: string;
  adminEmail: string;
}) => {
  const { organizationId, organizationName, adminEmail } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    updateOrganizationStatusAction,
    {
      successMessage: "Organization activated",
      errorMessage: "An error occurred while activating the organization",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title={`Activate ${organizationName}?`}
      description={
        <>
          This sets the organization to active and sends the activation email to{" "}
          <strong className="font-semibold text-foreground">
            {adminEmail}
          </strong>
          .
        </>
      }
      confirmLabel="Activate account"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, action: "activate" })}
      trigger={
        <Button className="rounded-lg">
          <CheckIcon className="mr-2 size-4" />
          Activate account
        </Button>
      }
    />
  );
};

const statusButtonConfig: Record<
  "ACTIVE" | "DISABLED",
  {
    label: string;
    action: OrganizationStatusAction;
    description: string;
    confirmVariant: "destructive" | "default";
    successMessage: string;
    errorMessage: string;
  }
> = {
  ACTIVE: {
    label: "Disable",
    action: "disable",
    description:
      "Its users are locked out of the customer portal until the organization is enabled again.",
    confirmVariant: "destructive",
    successMessage: "Organization disabled",
    errorMessage: "An error occurred while disabling the organization",
  },
  DISABLED: {
    label: "Enable",
    action: "enable",
    description: "Its users regain access to the customer portal.",
    confirmVariant: "default",
    successMessage: "Organization enabled",
    errorMessage: "An error occurred while enabling the organization",
  },
};

export const ToggleOrganizationStatus = (props: {
  organizationId: string;
  organizationName: string;
  status: "ACTIVE" | "DISABLED";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { organizationId, organizationName, status, open, onOpenChange } =
    props;
  const {
    label,
    action,
    description,
    confirmVariant,
    successMessage,
    errorMessage,
  } = statusButtonConfig[status];

  const { executeAsync, isExecuting } = useConfirmAction(
    updateOrganizationStatusAction,
    {
      successMessage,
      errorMessage,
      onSuccess: () => onOpenChange(false),
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`${label} ${organizationName}?`}
      description={description}
      confirmLabel={label}
      confirmVariant={confirmVariant}
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, action })}
    />
  );
};
