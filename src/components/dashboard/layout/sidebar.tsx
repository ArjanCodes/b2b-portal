import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { validateLuciaSession } from "@/lib/auth";
import {
  Armchair,
  Building,
  Home,
  ReceiptText,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Users2Icon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export const Sidebar = async () => {
  const basePath = "/dashboard";

  const { user } = await validateLuciaSession();

  return (
    <SidebarComponent>
      <SidebarHeader>
        <Link href={basePath} className="flex items-center gap-2 font-semibold">
          <Image
            src="/logo-dark.png"
            width={140}
            height={70}
            alt="ArjanCodes Logo"
            className="hidden hover:brightness-110 dark:block"
          />
          <Image
            src="/logo-light.png"
            width={140}
            height={70}
            alt="ArjanCodes Logo"
            className="block hover:brightness-95 dark:hidden"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          <SidebarItem>
            <SidebarLink href={basePath}>
              <Home className="size-4" />
              Home
            </SidebarLink>
          </SidebarItem>
          <SidebarItem>
            <SidebarLink href={basePath + "/products"}>
              <ShoppingCart className="size-4" />
              Products
            </SidebarLink>
          </SidebarItem>
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organization"
            href={basePath + "/organization"}
          >
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/seats"}>
                <Armchair className="mr-2 size-4" />
                Seats
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/billing"}>
                <ReceiptText className="mr-2 size-4" />
                Billing
              </SidebarLink>
            </SidebarItem>
            <SidebarItem>
              <SidebarLink href={basePath + "/organization/members"}>
                <Users2Icon className="mr-2 size-4" />
                Members
              </SidebarLink>
            </SidebarItem>
          </SidebarExpandableItem>

          <SidebarItem>
            <SidebarLink href={basePath + "/settings"}>
              <Settings className="size-4" />
              Settings
            </SidebarLink>
          </SidebarItem>
          {user?.isSysAdmin ? (
            <SidebarItem>
              <SidebarLink href={basePath + "/admin"}>
                <ShieldAlert className="size-4" />
                Admin
              </SidebarLink>
            </SidebarItem>
          ) : null}
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
