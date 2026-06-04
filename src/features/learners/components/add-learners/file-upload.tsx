"use client";

import { bulkCreateLearnersAction } from "@/features/learners/actions";
import { BulkUploadForm } from "@/components/ui/bulk-upload-form";
import { PlusIcon } from "lucide-react";

export const AddLearnersFileUpload = () => {
  return (
    <BulkUploadForm
      action={bulkCreateLearnersAction}
      description="Make sure the file contains the columns: name, email, courseIds (optional)."
      submitLabel="Add learners"
      submitIcon={<PlusIcon className="mr-2 size-4" />}
      successMessage="Learners created successfully"
      errorMessage="Failed to create learners"
      inputId="learner-step7"
      submitId="learner-step8"
    />
  );
};
