"use client";

import { BulkUploadForm } from "@/components/ui/bulk-upload-form";
import { bulkSeatAssignmentAction } from "@/features/seats/actions";

type Props = {
  courseId: string;
  disabled?: boolean;
};

export const BulkAssign = (props: Props) => {
  const { courseId, disabled } = props;

  return (
    <BulkUploadForm
      action={bulkSeatAssignmentAction}
      fields={{ courseId }}
      description="Make sure the file contains the columns: name, email."
      submitLabel="Submit"
      successMessage="Seats assigned successfully"
      errorMessage="Failed to assign seats"
      disabled={disabled}
      inputId="seat-step8"
      submitId="seat-step9"
    />
  );
};
