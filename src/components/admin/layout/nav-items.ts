import {
  BookOpenText,
  Building,
  FileText,
  InboxIcon,
  type LucideIcon,
  ReceiptText,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  highlightSublinks: boolean;
  isInbox?: boolean;
  isOrganizations?: boolean;
};

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

export const adminNavGroups: AdminNavGroup[] = [
  {
    label: "Admin",
    items: [
      {
        href: "/admin",
        label: "Inbox",
        icon: InboxIcon,
        highlightSublinks: false,
        isInbox: true,
      },
      {
        href: "/admin/organizations",
        label: "Organizations",
        icon: Building,
        highlightSublinks: true,
        isOrganizations: true,
      },
    ],
  },
  {
    label: "Sales",
    items: [
      {
        href: "/admin/invoices",
        label: "Invoices",
        icon: ReceiptText,
        highlightSublinks: true,
      },
      {
        href: "/admin/quotes",
        label: "Quotes",
        icon: FileText,
        highlightSublinks: true,
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        href: "/admin/courses",
        label: "Courses",
        icon: BookOpenText,
        highlightSublinks: true,
      },
    ],
  },
];
