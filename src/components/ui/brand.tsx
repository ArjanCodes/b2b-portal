import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<typeof Link>, "href" | "children"> & {
  href?: string;
  width?: number;
};

const LOGOS = [
  {
    src: "/logo-dark.png",
    intrinsicWidth: 11353,
    intrinsicHeight: 2811,
    className: "hidden hover:brightness-110 dark:block",
  },
  {
    src: "/logo-light.png",
    intrinsicWidth: 11303,
    intrinsicHeight: 2744,
    className: "block hover:brightness-95 dark:hidden",
  },
] as const;

export const Brand = (props: Props) => {
  const { href, width = 180, className, ...rest } = props;
  return (
    <Link
      {...rest}
      href={href || "/dashboard"}
      className={cn("flex items-center gap-1", className)}
    >
      {LOGOS.map((logo) => (
        <Image
          key={logo.src}
          loading="eager"
          src={logo.src}
          width={logo.intrinsicWidth}
          height={logo.intrinsicHeight}
          sizes={`${width}px`}
          style={{ width, height: "auto" }}
          alt="ArjanCodes Logo"
          className={logo.className}
        />
      ))}

      <span className="sr-only">ArjanCodes</span>
    </Link>
  );
};
