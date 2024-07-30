import { config } from "@/config";
import { Building, Home, School, Settings, ShoppingCart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SidebarLink } from "./sidebar-link";

export const Sidebar = () => {
  const basePath = "/dashboard";

  return (
    <div className="flex h-full max-h-screen flex-col gap-2">
      <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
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
            className="block hover:brightness-110 dark:hidden"
          />
        </Link>
      </div>
      <div className="flex-1">
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          <SidebarLink href={basePath}>
            <Home className="size-4" />
            Home
          </SidebarLink>
          <SidebarLink href={basePath + "/products"}>
            <ShoppingCart className="size-4" />
            Products
          </SidebarLink>
          {config.featureFlags.orderingEnabled ? (
            <SidebarLink href={basePath + "/products"}>
              <School className="size-4" />
              Products
            </SidebarLink>
          ) : null}
          <SidebarLink href={basePath + "/organization"}>
            <Building className="size-4" />
            Organization
          </SidebarLink>
          <SidebarLink href={basePath + "/settings"}>
            <Settings className="size-4" />
            Settings
          </SidebarLink>
        </nav>
      </div>
    </div>
  );
};
