import { CheckCircle2, CircleDot, XCircle } from "lucide-react";
import type { TaxIdVerificationStatus } from "@/features/billing/core";
import { cn } from "@/lib/utils";

type Props = {
  status: TaxIdVerificationStatus | null;
};

export const StatusIcon = (props: Props) => {
  const { status } = props;

  const classes = "absolute right-3 top-1/2 size-5 -translate-y-1/2";

  if (status === "unverified") {
    return <XCircle className={cn(classes, "text-destructive")} />;
  } else if (status === "pending") {
    return <CircleDot className={cn(classes)} />;
  } else if (status === "verified") {
    return <CheckCircle2 className={cn(classes, "text-green-600")} />;
  } else {
    return null;
  }
};
