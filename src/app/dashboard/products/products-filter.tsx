"use client";
import { Toggle } from "@/components/ui/toggle";
import { CheckIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export const ProductsFilter = () => {
  const searchParams = useSearchParams();
  const [filterOwned, setFilterOwned] = useState(
    searchParams.has("filterOwned")
      ? searchParams.get("filterOwned") === "true"
      : false,
  );

  const [showAll, setShowAll] = useState(!searchParams.has("filterOwned"));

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
            search.delete("filterOwned");
          } else {
            search.set("filterOwned", "true");
          }

          setShowAll(pressed);
          setFilterOwned(!pressed);

          const searchStr = search.toString();
          const url = searchStr ? `${pathname}?${searchStr}` : pathname;
          router.replace(url);
        }}
      >
        {filterOwned ? null : <CheckIcon className="mr-2 size-4" />}
        Show all
      </Toggle>
      <Toggle
        className="w-fit rounded-2xl"
        variant="outline"
        aria-label="Only owned products"
        pressed={filterOwned}
        onPressedChange={(pressed) => {
          const search = new URLSearchParams(searchParams);
          if (pressed) {
            search.set("filterOwned", "true");
          } else {
            search.delete("filterOwned");
          }

          setFilterOwned(pressed);
          setShowAll(!pressed);

          const searchStr = search.toString();
          const url = searchStr ? `${pathname}?${searchStr}` : pathname;
          router.replace(url);
        }}
      >
        {filterOwned ? <CheckIcon className="mr-2 size-4" /> : null}
        Only owned products
      </Toggle>
    </div>
  );
};
