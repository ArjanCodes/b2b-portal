export const organizationSections = [
  { segment: "details", label: "Details" },
  { segment: "users", label: "Users" },
  { segment: "seats", label: "Seats" },
  { segment: "learners", label: "Learners" },
  { segment: "quotes", label: "Quotes" },
  { segment: "invoices", label: "Invoices" },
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
