"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { ToggleWithCheck } from "../../../components/ui/toggle-with-check";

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

  const handlePressChange = useCallback(
    (pressed: boolean) => {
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
    },
    [searchParams, pathname, router],
  );

  return (
    <div className="flex gap-2">
      <ToggleWithCheck
        className="w-fit rounded-2xl"
        variant="outline"
        aria-label="Show all products"
        pressed={showAll}
        onPressedChange={handlePressChange}
      >
        Show all
      </ToggleWithCheck>
      <ToggleWithCheck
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
        Only owned products
      </ToggleWithCheck>
    </div>
  );
};
