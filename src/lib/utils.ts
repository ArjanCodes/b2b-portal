import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// `text-meta` (13px) and `text-title` (28px) are sizes from globals.css.
// Unknown `text-*` classes count as colours, so without this
// `text-meta text-muted-foreground` would drop the size.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["meta", "title"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
