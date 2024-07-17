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

  const pathname = usePathname();
  const router = useRouter();

  const handlePressedChange = (pressed: boolean) => {
    console.log("pressed", pressed);
    const search = new URLSearchParams(searchParams);
    if (pressed) {
      search.set("showOwned", "true");
    } else {
      search.delete("showOwned");
    }

    setShowOwned(pressed);

    const searchStr = search.toString();
    const url = searchStr ? `${pathname}?${searchStr}` : pathname;
    router.replace(url);
  };

  return (
    <Toggle
      className="w-fit rounded-2xl"
      variant="outline"
      aria-label="Show owned products"
      pressed={showOwned}
      onPressedChange={handlePressedChange}
    >
      {showOwned ? <CheckIcon className="mr-2 size-4" /> : null}
      Show owned products
    </Toggle>
  );
};
