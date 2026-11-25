"use client";

import { BulkUploadForm } from "@/components/ui/bulk-upload-form";
import { bulkSeatAssignmentAction } from "@/features/seats/actions";
import { partialFailureMessage } from "@/features/seats/components/outcome-message";

const bulkSeatAssignmentReportingFailures: typeof bulkSeatAssignmentAction =
  async (input) => {
    const result = await bulkSeatAssignmentAction(input);
    const failure = partialFailureMessage(result?.data?.data);

    return failure ? { serverError: failure } : result;
  };

type Props = {
  courseId: string;
  disabled?: boolean;
};

export const BulkAssign = (props: Props) => {
  const { courseId, disabled } = props;

  return (
    <BulkUploadForm
      action={bulkSeatAssignmentReportingFailures}
      fields={{ courseId }}
      submitLabel="Assign seats"
      successMessage="Seats assigned successfully"
      errorMessage="Failed to assign seats"
      disabled={disabled}
      inputId="seat-step8"
      submitId="seat-step9"
    />
  );
};
