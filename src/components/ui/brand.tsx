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
        loading="eager"
        src="/logo-dark.png"
        width={width || 180}
        height={height || 90}
        alt="ArjanCodes Logo"
        className="hidden h-auto hover:brightness-110 dark:block"
      />
      <Image
        loading="eager"
        src="/logo-light.png"
        width={width || 180}
        height={height || 90}
        alt="ArjanCodes Logo"
        className="block h-auto hover:brightness-95 dark:hidden"
      />

      <span className="sr-only">ArjanCodes</span>
    </Link>
  );
};
