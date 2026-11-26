"use client";

import { PlusIcon } from "lucide-react";
import { BulkUploadForm } from "@/components/ui/bulk-upload-form";
import { bulkCreateLearnersAction } from "@/features/learners/actions";

export const AddLearnersFileUpload = () => {
  return (
    <BulkUploadForm
      action={bulkCreateLearnersAction}
      description="Columns: name, email, and optional courseIds (find a course ID in its /dashboard/courses/<id> URL or via the API)."
      submitLabel="Add learners"
      submitIcon={<PlusIcon className="mr-2 size-4" />}
      successMessage="Learners created successfully"
      errorMessage="Failed to create learners"
      inputId="learner-step7"
      submitId="learner-step8"
    />
  );
};
