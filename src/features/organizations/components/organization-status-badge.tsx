import type { OrganizationStatus } from "@prisma/client";
import { type PillTone, StatusPill } from "@/components/admin/list-rows";

const tones: Record<OrganizationStatus, PillTone> = {
  PENDING: "attention",
  ACTIVE: "success",
  DISABLED: "neutral",
};

export const OrganizationStatusBadge = ({
  status,
}: {
  status: OrganizationStatus;
}) => (
  <StatusPill tone={tones[status]} className="capitalize">
    {status.toLowerCase()}
  </StatusPill>
);
