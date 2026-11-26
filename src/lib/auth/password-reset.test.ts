import { describe, expect, it } from "vitest";
import {
  generatePasswordResetToken,
  isUsablePasswordResetToken,
} from "@/lib/auth/password-reset";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

const issueToken = async () => {
  const organization = await seedOrganization();
  const user = await seedUser({ organizationId: organization.id });
  return generatePasswordResetToken(user.id);
};

describe("isUsablePasswordResetToken", () => {
  it("accepts a token that was issued and has not expired", async () => {
    const token = await issueToken();

    expect(await isUsablePasswordResetToken(token)).toBe(true);
  });

  it("rejects a token that was never issued", async () => {
    await issueToken();

    expect(await isUsablePasswordResetToken("not-a-token")).toBe(false);
  });

  it("rejects a token after it has expired", async () => {
    const token = await issueToken();
    await db.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await isUsablePasswordResetToken(token)).toBe(false);
  });
});
