import {
  Sidebar as SidebarComponent,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
} from "@/components/ui/sidebar";
import { validateLuciaSession } from "@/lib/auth";
import { searchOrganizations } from "@/lib/crud/organizations";
import { Building, Home } from "lucide-react";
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
          <SidebarExpandableItem
            icon={<Building className="size-4" />}
            label="Organizations"
            href={basePath + "/organizations"}
          >
            {organizations.map((org) => (
              <SidebarItem key={org.id}>
                <SidebarLink href={basePath + "/organizations/" + org.id}>
                  {org.name}
                </SidebarLink>
              </SidebarItem>
            ))}
          </SidebarExpandableItem>
        </nav>
      </SidebarContent>
    </SidebarComponent>
  );
};
