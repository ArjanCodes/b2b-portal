"use client";

import { createStore, Provider } from "jotai";
import { useHydrateAtoms } from "jotai/react/utils";
import { type ReactNode, useMemo } from "react";
import {
  countryAtom,
  organizationDiscountAtom,
  quantityAtom,
  unitPriceAtom,
} from "@/features/orders/atoms";

interface OrderHydrationProps {
  stripeProductId: string;
  children: ReactNode;
  organizationDiscount?: number;
  country?: string;
  unitPrice?: number;
  quantity?: number;
}

function HydrateAtoms({
  children,
  unitPrice,
  country,
  organizationDiscount,
  quantity,
}: Omit<OrderHydrationProps, "children" | "stripeProductId"> & {
  children: ReactNode;
}) {
  useHydrateAtoms([
    [organizationDiscountAtom, organizationDiscount ?? 0],
    [unitPriceAtom, unitPrice ?? 0],
    [countryAtom, country ?? "NL"],
    [quantityAtom, quantity ?? 2],
  ] as const);

  return <>{children}</>;
}

export function OrderHydration({
  children,
  unitPrice = 0,
  country = "NL",
  organizationDiscount = 0,
  quantity = 2,
}: OrderHydrationProps) {
  // The order props are fixed for the lifetime of this component (a fresh
  // OrderHydration mounts per order page), so the store only needs creating once.
  const store = useMemo(() => createStore(), []);

  return (
    <Provider store={store}>
      <HydrateAtoms
        unitPrice={unitPrice}
        country={country}
        organizationDiscount={organizationDiscount}
        quantity={quantity}
      >
        {children}
      </HydrateAtoms>
    </Provider>
  );
}
