import type { OrganizationStatus } from "@prisma/client";
import { Badge, type BadgeProps } from "@/components/ui/badge";

const variants: Record<OrganizationStatus, BadgeProps["variant"]> = {
  PENDING: "default",
  ACTIVE: "outline",
  DISABLED: "destructive",
};

export const OrganizationStatusBadge = ({
  status,
}: {
  status: OrganizationStatus;
}) => (
  <Badge variant={variants[status]} className="capitalize">
    {status.toLowerCase()}
  </Badge>
);
