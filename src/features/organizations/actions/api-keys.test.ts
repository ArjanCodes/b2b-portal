import type { Organization, OrganizationStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteApiKeyAction,
  generateApiKeyAction,
  regenerateApiKeyAction,
} from "@/features/organizations/actions/api-keys";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/features/organizations/db";
import { generateApiKey } from "@/lib/auth/api-key";
import {
  ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
} from "@/lib/auth/policy";
import type { AuthedSession } from "@/lib/auth/session";
import { getCurrentSession } from "@/lib/auth/session";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getCurrentSession: vi.fn() }));
vi.mock("@/features/organizations/db", () => ({
  getOrganizationById: vi.fn(),
  updateOrganizationById: vi.fn(),
}));
vi.mock("@/lib/auth/api-key", () => ({ generateApiKey: vi.fn() }));
vi.mock("@/lib/helpers/logger", () => ({
  logger: { error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const mockGetCurrentSession = vi.mocked(getCurrentSession);
const mockGetOrganizationById = vi.mocked(getOrganizationById);
const mockUpdateOrganizationById = vi.mocked(updateOrganizationById);
const mockGenerateApiKey = vi.mocked(generateApiKey);

const sessionWithRole = (role: Role) =>
  ({
    user: {
      id: "user_1",
      emailVerified: true,
      isSysAdmin: false,
      role,
      organizationId: "org_1",
    },
    session: { id: "session_1", impersonatedBy: null },
  }) as unknown as AuthedSession;

const makeOrg = (
  status: OrganizationStatus,
  apiKey: string | null = null,
): Organization =>
  ({
    id: "org_1",
    status,
    appId: "app_1",
    apiKey,
  }) as unknown as Organization;

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCurrentSession.mockResolvedValue(sessionWithRole("ADMIN"));
  mockGenerateApiKey.mockResolvedValue("secret_api_key");
});

describe("API key actions require an active organization", () => {
  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks generateApiKeyAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status, null));

    const result = await generateApiKeyAction();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockGenerateApiKey).not.toHaveBeenCalled();
  });

  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks regenerateApiKeyAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status, "hashed_key"));

    const result = await regenerateApiKeyAction();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockGenerateApiKey).not.toHaveBeenCalled();
  });

  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks deleteApiKeyAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status, "hashed_key"));

    const result = await deleteApiKeyAction();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });

  it("allows generateApiKeyAction for an active organization", async () => {
    mockGetOrganizationById.mockResolvedValue(makeOrg("ACTIVE", null));

    const result = await generateApiKeyAction();

    expect(result?.data).toEqual({ appId: "app_1", apiKey: "secret_api_key" });
    expect(mockGenerateApiKey).toHaveBeenCalledWith("org_1");
  });

  it("allows regenerateApiKeyAction for an active organization", async () => {
    mockGetOrganizationById.mockResolvedValue(makeOrg("ACTIVE", "hashed_key"));

    const result = await regenerateApiKeyAction();

    expect(result?.data).toEqual({ appId: "app_1", apiKey: "secret_api_key" });
    expect(mockGenerateApiKey).toHaveBeenCalledWith("org_1");
  });

  it("allows deleteApiKeyAction for an active organization", async () => {
    mockGetOrganizationById.mockResolvedValue(makeOrg("ACTIVE", "hashed_key"));

    const result = await deleteApiKeyAction();

    expect(result?.data).toEqual({});
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith("org_1", {
      apiKey: null,
    });
  });

  it("blocks every API key action for a user-role member", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionWithRole("USER"));
    mockGetOrganizationById.mockResolvedValue(makeOrg("ACTIVE", "hashed_key"));

    expect((await generateApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect((await regenerateApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect((await deleteApiKeyAction())?.serverError).toBe(
      ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
    );
    expect(mockGenerateApiKey).not.toHaveBeenCalled();
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });
});
