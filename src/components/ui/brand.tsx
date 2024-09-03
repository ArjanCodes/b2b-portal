import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";

type Props = {
  href?: string;
  width?: number;
  height?: number;
  className?: string;
};

export const Brand = (props: Props) => {
  const { href, width, height, className } = props;
  return (
    <Link
      href={href || "/dashboard"}
      className={cn("flex items-center gap-1", className)}
    >
      <Image
        src="/logo-dark.png"
        width={width || 144}
        height={height || 72}
        alt="ArjanCodes Logo"
        className="hidden hover:brightness-110 dark:block"
      />
      <Image
        src="/logo-light.png"
        width={width || 144}
        height={height || 72}
        alt="ArjanCodes Logo"
        className="block hover:brightness-95 dark:hidden"
      />

      <span className="sr-only">ArjanCodes</span>
      <Badge
        variant="outline"
        className="h-[20px] rounded-full border-[#142D45] px-1.5 py-[0.0625rem] text-[10px] uppercase tracking-wider text-[#142D45] dark:border-primary dark:text-primary"
      >
        Business
      </Badge>
    </Link>
  );
};
