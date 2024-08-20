import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { validateLuciaSession } from "@/lib/auth";
import { searchOrganizations } from "@/lib/crud/organizations";
import { Building, Home, UserIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export const Sidebar = async () => {
  const basePath = "/admin";

  const { user } = await validateLuciaSession();

  if (!user || !user.isSysAdmin) {
    return null;
  }

  const organizations = await searchOrganizations({});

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
            <SidebarLink href={basePath + "/organizations"}>
              <Building className="size-4" />
              Organizations
            </SidebarLink>
          </SidebarItem>

          <SidebarItem>
            <SidebarLink href={basePath + "/users"}>
              <UserIcon className="size-4" />
              Users
            </SidebarLink>
          </SidebarItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
