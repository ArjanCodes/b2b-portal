export const organizationSections = [
  { segment: "details", label: "Details" },
  { segment: "users", label: "Users" },
  { segment: "seats", label: "Seats" },
  { segment: "learners", label: "Learners" },
  { segment: "invoices", label: "Invoices" },
  { segment: "quotes", label: "Quotes" },
] as const;

export type OrganizationSectionSegment =
  (typeof organizationSections)[number]["segment"];

export const organizationSectionHref = (
  organizationId: string,
  segment?: OrganizationSectionSegment,
) =>
  segment
    ? `/admin/organizations/${organizationId}/${segment}`
    : `/admin/organizations/${organizationId}`;
