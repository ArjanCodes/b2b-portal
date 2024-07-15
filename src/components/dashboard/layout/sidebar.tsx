import { config } from "@/config";
import {
  Building,
  Home,
  Package2,
  School,
  Settings,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";
import { SidebarLink } from "./sidebar-link";

export const Sidebar = () => {
  const basePath = "/dashboard";

  return (
    <div className="flex h-full max-h-screen flex-col gap-2">
      <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
        <Link href={basePath} className="flex items-center gap-2 font-semibold">
          <Package2 className="size-6" />
          <span className="">ArjanCodes</span>
        </Link>
      </div>
      <div className="flex-1">
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          <SidebarLink href={basePath}>
            <Home className="size-4" />
            Home
          </SidebarLink>
          <SidebarLink href={basePath + "/orders"}>
            <ShoppingCart className="size-4" />
            Orders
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
      {/* <div className="mt-auto p-4">
        <Card>
          <CardHeader className="p-2 pt-0 md:p-4">
            <CardTitle>Upgrade to Pro</CardTitle>
            <CardDescription>
              Unlock all features and get unlimited access to our support team.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-2 pt-0 md:p-4 md:pt-0">
            <Button size="sm" className="w-full">
              Upgrade
            </Button>
          </CardContent>
        </Card>
      </div> */}
    </div>
  );
};
