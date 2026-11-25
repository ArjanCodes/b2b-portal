import {
  BookOpenText,
  Building,
  FileTextIcon,
  GraduationCap,
  Home,
  Package2Icon,
  ReceiptText,
  Settings2Icon,
  User2,
  Users2Icon,
} from "lucide-react";

export const dashboardBasePath = "/dashboard";

export const mainNavItems = [
  { href: dashboardBasePath, label: "Home", icon: Home, exact: true },
  {
    href: `${dashboardBasePath}/courses`,
    label: "Courses",
    icon: BookOpenText,
    exact: false,
  },
  {
    href: `${dashboardBasePath}/learners`,
    label: "Learners",
    icon: GraduationCap,
    exact: false,
  },
];

export const profileNavItem = {
  href: `${dashboardBasePath}/profile`,
  label: "Profile",
  icon: User2,
};

export const organizationNav = {
  href: `${dashboardBasePath}/organization`,
  label: "Organization",
  icon: Building,
  items: [
    {
      href: `${dashboardBasePath}/organization`,
      label: "General",
      icon: Settings2Icon,
    },
    {
      href: `${dashboardBasePath}/organization/billing`,
      label: "Billing",
      icon: ReceiptText,
    },
    {
      href: `${dashboardBasePath}/organization/members`,
      label: "Members",
      icon: Users2Icon,
    },
    {
      href: `${dashboardBasePath}/organization/billing-history`,
      label: "Billing history",
      icon: Package2Icon,
    },
    {
      href: `${dashboardBasePath}/organization/quotes`,
      label: "Quotes",
      icon: FileTextIcon,
    },
  ],
};
