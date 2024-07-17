"use client";
import { Toggle } from "@/components/ui/toggle";
import { CheckIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export const ProductsFilter = () => {
  const searchParams = useSearchParams();
  const [showOwned, setShowOwned] = useState(
    searchParams.has("showOwned")
      ? searchParams.get("showOwned") === "true"
      : false,
  );

  const [showAll, setShowAll] = useState(!searchParams.has("showOwned"));

  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="flex gap-2">
      <Toggle
        className="w-fit rounded-2xl"
        variant="outline"
        aria-label="Show all products"
        pressed={showAll}
        onPressedChange={(pressed) => {
          const search = new URLSearchParams(searchParams);
          if (pressed) {
            search.delete("showOwned");
          } else {
            search.set("showOwned", "true");
          }

          setShowAll(pressed);
          setShowOwned(!pressed);

          const searchStr = search.toString();
          const url = searchStr ? `${pathname}?${searchStr}` : pathname;
          router.replace(url);
        }}
      >
        {showOwned ? null : <CheckIcon className="mr-2 size-4" />}
        Show all
      </Toggle>
      <Toggle
        className="w-fit rounded-2xl"
        variant="outline"
        aria-label="Show owned products"
        pressed={showOwned}
        onPressedChange={(pressed) => {
          const search = new URLSearchParams(searchParams);
          if (pressed) {
            search.set("showOwned", "true");
          } else {
            search.delete("showOwned");
          }

          setShowOwned(pressed);
          setShowAll(!pressed);

          const searchStr = search.toString();
          const url = searchStr ? `${pathname}?${searchStr}` : pathname;
          router.replace(url);
        }}
      >
        {showOwned ? <CheckIcon className="mr-2 size-4" /> : null}
        Show owned products
      </Toggle>
    </div>
  );
};
