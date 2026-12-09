import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// `text-meta` is the 13px size from globals.css. Unknown `text-*` classes
// count as colours, so without this `text-meta text-muted-foreground` would
// drop the size.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["meta"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
