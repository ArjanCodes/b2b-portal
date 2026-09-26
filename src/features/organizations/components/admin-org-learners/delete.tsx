"use client";

import { Trash2 } from "lucide-react";
import { useParams } from "next/navigation";
import { RowAction } from "@/components/admin/row-action";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { adminDeleteLearnerAction } from "@/features/learners/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  name: string;
  email: string;
  organizationName: string;
};

export const DeleteLearner = (props: Props) => {
  const { name, email, organizationName } = props;
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    adminDeleteLearnerAction,
    {
      successMessage: "Learner removed",
      errorMessage: "The learner could not be removed",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Remove learner"
      description={`Remove ${name} from ${organizationName}? Their seats become unassigned.`}
      confirmLabel="Remove"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, email })}
      trigger={
        <RowAction
          icon={Trash2}
          label="Remove"
          aria-label={`Remove ${name}`}
          danger
        />
      }
    />
  );
};
