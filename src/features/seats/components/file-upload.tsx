"use client";

import { BulkUploadForm } from "@/components/ui/bulk-upload-form";
import { bulkSeatAssignmentAction } from "@/features/seats/actions";
import { partialFailureMessage } from "@/features/seats/components/outcome-message";

// The action reports per-learner outcomes, and a batch in which some grants
// failed must not read as a blanket success. The shared upload form only knows
// a fixed success and error message, so this wrapper turns a partial failure
// into a server error naming the failed learners' emails; a fully successful
// batch flows through untouched.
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
