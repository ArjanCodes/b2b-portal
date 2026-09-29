export const STALE_AFTER_DAYS = {
  organization: 3,
  quote: 7,
  invoice: 7,
} as const;

export type PendingOrganization = {
  id: string;
  name: string;
  adminEmail: string | null;
  country: string;
  createdAt: Date | null;
};

export type InboxOrganizationRow = {
  id: string;
  name: string;
  adminEmail: string | null;
  country: string;
  age: string;
  isStale: boolean;
  href: string;
};

export type Inbox = {
  awaitingReview: InboxOrganizationRow[];
  total: number;
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const AGE_UNITS = [
  { unit: "week", milliseconds: WEEK },
  { unit: "day", milliseconds: DAY },
  { unit: "hour", milliseconds: HOUR },
  { unit: "minute", milliseconds: MINUTE },
] as const satisfies {
  unit: Intl.RelativeTimeFormatUnit;
  milliseconds: number;
}[];

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

const formatAge = (elapsed: number) => {
  const { unit, milliseconds } =
    AGE_UNITS.find((candidate) => elapsed >= candidate.milliseconds) ??
    AGE_UNITS[AGE_UNITS.length - 1];

  return relativeTime.format(-Math.floor(elapsed / milliseconds), unit);
};

const formatCountry = (country: string) => {
  if (!/^[A-Za-z]{2}$/.test(country)) {
    return country;
  }

  return regionNames.of(country.toUpperCase()) ?? country;
};

const byOldestFirst = (a: PendingOrganization, b: PendingOrganization) => {
  if (!a.createdAt) return b.createdAt ? 1 : 0;
  if (!b.createdAt) return -1;
  return a.createdAt.getTime() - b.createdAt.getTime();
};

const toOrganizationRow = (
  organization: PendingOrganization,
  now: Date,
): InboxOrganizationRow => {
  const elapsed = organization.createdAt
    ? now.getTime() - organization.createdAt.getTime()
    : null;

  return {
    id: organization.id,
    name: organization.name,
    adminEmail: organization.adminEmail,
    country: formatCountry(organization.country),
    age: elapsed === null ? "unknown" : formatAge(elapsed),
    isStale: elapsed !== null && elapsed > STALE_AFTER_DAYS.organization * DAY,
    href: `/admin/organizations/${organization.id}`,
  };
};

export const buildInbox = (input: {
  pendingOrganizations: PendingOrganization[];
  now: Date;
}): Inbox => {
  const awaitingReview = input.pendingOrganizations
    .toSorted(byOldestFirst)
    .map((organization) => toOrganizationRow(organization, input.now));

  return {
    awaitingReview,
    total: awaitingReview.length,
  };
};
