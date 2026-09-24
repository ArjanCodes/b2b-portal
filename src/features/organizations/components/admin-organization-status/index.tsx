"use client";

import type { OrganizationStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { updateOrganizationStatusAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  status: OrganizationStatus;
  adminEmail: string;
};

export const OrganizationStatusRow = (props: Props) => {
  const { organizationId, status, adminEmail } = props;

  return (
    <Card className="flex items-center justify-between gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="font-medium text-sm">Status</span>
        <Badge
          variant={status === "ACTIVE" ? "outline" : "default"}
          className="capitalize"
        >
          {status.toLowerCase()}
        </Badge>
      </div>
      {status === "PENDING" ? (
        <ActivateOrganization
          organizationId={organizationId}
          adminEmail={adminEmail}
        />
      ) : null}
    </Card>
  );
};

const ActivateOrganization = (props: {
  organizationId: string;
  adminEmail: string;
}) => {
  const { organizationId, adminEmail } = props;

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
      title="Activate account"
      description={`This sets the organization to active and sends the activation email to ${adminEmail}.`}
      confirmLabel="Activate"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, action: "activate" })}
      trigger={<Button size="sm">Activate account</Button>}
    />
  );
};
