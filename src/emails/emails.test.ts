import { render } from "react-email";
import { describe, expect, test } from "vitest";
import AccountActivatedMail from "@/emails/account-activated";
import AccountInReviewMail from "@/emails/account-in-review";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import OrganizationInviteMail from "@/emails/organization-invite";
import QuoteCreatedMail from "@/emails/quote-created";
import RequestEmailChangeMail from "@/emails/request-email-change";
import ResetPasswordMail from "@/emails/reset-password";
import SeatsAvailableMail from "@/emails/seats-available";
import VerifyMail from "@/emails/verify-email";
import VerifyChangeEmail from "@/emails/verify-email-change";

const URL = "https://example.com/action";

const TEMPLATES = [
  [
    "account-activated",
    AccountActivatedMail({ firstName: "John", orderUrl: URL }),
  ],
  ["account-in-review", AccountInReviewMail()],
  [
    "existing-customer-invite",
    ExistingCustomerInviteMail({ resetPasswordUrl: URL }),
  ],
  [
    "organization-invite",
    OrganizationInviteMail({
      inviteeName: "John Doe",
      organizationName: "Acme Corporation",
      invitationCode: "K7P49XQM",
      invitationUrl: URL,
    }),
  ],
  ["quote-created", QuoteCreatedMail(QuoteCreatedMail.PreviewProps)],
  [
    "request-email-change",
    RequestEmailChangeMail({
      verificationCode: "564871",
      verificationUrl: URL,
    }),
  ],
  ["reset-password", ResetPasswordMail({ resetPasswordUrl: URL })],
  ["seats-available", SeatsAvailableMail({ seatAssignmentUrl: URL })],
  [
    "verify-email-change",
    VerifyChangeEmail({
      newEmail: "new@example.com",
      oldEmail: "old@example.com",
    }),
  ],
  [
    "verify-email",
    VerifyMail({
      name: "John Doe",
      verificationCode: "564871",
      verificationUrl: URL,
    }),
  ],
] as const;

describe("email templates", () => {
  test.each(TEMPLATES)(
    "%s renders without CSS variables",
    async (_, element) => {
      const html = await render(element);
      expect(html).not.toContain("var(");
      expect(html).toContain("max-width:28rem");
    },
  );
});

describe("seats available email", () => {
  test("explains that a seat is for one person", async () => {
    const element = SeatsAvailableMail({ seatAssignmentUrl: URL });
    const html = await render(element);
    const text = await render(element, { plainText: true });

    expect(html).toContain("Your seats are ready to assign");
    expect(text).toContain("Each seat is for one person.");
    expect(text).toContain(
      "You can undo an assignment for 24 hours, after that the seat cannot be transferred.",
    );
  });
});
