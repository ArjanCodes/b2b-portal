import type { Organization, OrganizationStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOrganizationById } from "@/features/organizations/db";
import {
  assignSeatAction,
  bulkSeatAssignmentAction,
  unassignSeatAction,
} from "@/features/seats/actions";
import { assignSeatsToCourse } from "@/features/seats/core";
import { undoSeatAssignment } from "@/features/seats/undo-assignment";
import { ORGANIZATION_NOT_ACTIVE_MESSAGE } from "@/lib/auth/policy";
import type { AuthedSession } from "@/lib/auth/session";
import { getCurrentSession } from "@/lib/auth/session";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getCurrentSession: vi.fn() }));
vi.mock("@/features/organizations/db", () => ({
  getOrganizationById: vi.fn(),
}));
vi.mock("@/features/courses/db", () => ({ getCourseById: vi.fn() }));
vi.mock("@/features/learners/db", () => ({
  createLearner: vi.fn(),
  getLearnerByEmail: vi.fn(),
  getLearnerById: vi.fn(),
}));
vi.mock("@/features/seats/core", () => ({
  assignSeatsToCourse: vi.fn(),
  claimAndGrantSeat: vi.fn(),
}));
vi.mock("@/features/seats/db", () => ({
  createSeats: vi.fn(),
  deleteSeatsByIds: vi.fn(),
  getSeatById: vi.fn(),
  getSeatsByIds: vi.fn(),
  releasedSeatData: {},
  updateSeatById: vi.fn(),
}));
vi.mock("@/features/seats/offer-fulfillment", () => ({
  revokeStripeOffer: vi.fn(),
}));
vi.mock("@/features/seats/undo-assignment", () => ({
  undoSeatAssignment: vi.fn(),
}));
vi.mock("@/lib/helpers/file-parsers", () => ({
  parseUploadedFile: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe", () => ({ default: {} }));
vi.mock("@/lib/helpers/logger", () => ({
  logger: { error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const mockGetCurrentSession = vi.mocked(getCurrentSession);
const mockGetOrganizationById = vi.mocked(getOrganizationById);
const mockAssignSeatsToCourse = vi.mocked(assignSeatsToCourse);
const mockUndoSeatAssignment = vi.mocked(undoSeatAssignment);

const authedSession = {
  user: {
    id: "user_1",
    emailVerified: true,
    isSysAdmin: false,
    organizationId: "org_1",
  },
  session: { id: "session_1", impersonatedBy: null },
} as unknown as AuthedSession;

const makeOrg = (status: OrganizationStatus): Organization =>
  ({ id: "org_1", status }) as unknown as Organization;

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCurrentSession.mockResolvedValue(authedSession);
});

describe("dashboard seat actions require an active organization", () => {
  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks assignSeatAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status));

    const result = await assignSeatAction({
      courseId: "course_1",
      seats: [{ name: "Ada Lovelace", email: "ada@example.com" }],
    });

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockAssignSeatsToCourse).not.toHaveBeenCalled();
  });

  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks bulkSeatAssignmentAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status));
    const form = new FormData();
    form.append("courseId", "course_1");
    form.append(
      "bulkUpload",
      new File(["name,email\nAda,ada@example.com\n"], "learners.csv", {
        type: "text/csv",
      }),
    );

    const result = await bulkSeatAssignmentAction(form);

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockAssignSeatsToCourse).not.toHaveBeenCalled();
  });

  it.each<OrganizationStatus>([
    "PENDING",
    "DISABLED",
  ])("blocks unassignSeatAction for a %s organization", async (status) => {
    mockGetOrganizationById.mockResolvedValue(makeOrg(status));

    const result = await unassignSeatAction({
      courseId: "course_1",
      seatId: "seat_1",
    });

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(mockUndoSeatAssignment).not.toHaveBeenCalled();
  });
});
