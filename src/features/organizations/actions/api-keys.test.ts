import type { OrganizationStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  deleteApiKeyAction,
  generateApiKeyAction,
  regenerateApiKeyAction,
} from "@/features/organizations/actions/api-keys";
import { ORGANIZATION_NOT_ACTIVE_MESSAGE } from "@/lib/auth/policy";
import { db, signInAsMember } from "../../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const actions = [
  ["generateApiKeyAction", generateApiKeyAction, null],
  ["regenerateApiKeyAction", regenerateApiKeyAction, "hashed_key"],
  ["deleteApiKeyAction", deleteApiKeyAction, "hashed_key"],
] as const;

const statuses: OrganizationStatus[] = ["PENDING", "DISABLED"];

describe("API key actions require an active organization", () => {
  it.each(
    actions.flatMap(([name, action, apiKey]) =>
      statuses.map((status) => [name, status, action, apiKey] as const),
    ),
  )(
    "%s refuses a %s organization and keeps its key",
    async (_name, status, action, apiKey) => {
      const { organization } = await signInAsMember({ status, apiKey });

      const result = await action();

      expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
      expect(
        (
          await db.organization.findUniqueOrThrow({
            where: { id: organization.id },
          })
        ).apiKey,
      ).toBe(apiKey);
    },
  );
});
