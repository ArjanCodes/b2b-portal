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
        width={width || 190}
        height={height || 95}
        alt="ArjanCodes Logo"
        className="hidden hover:brightness-110 dark:block"
      />
      <Image
        src="/logo-light.png"
        width={width || 190}
        height={height || 95}
        alt="ArjanCodes Logo"
        className="block hover:brightness-95 dark:hidden"
      />

      <span className="sr-only">ArjanCodes</span>
    </Link>
  );
};
