"use client";

import { Provider, createStore } from "jotai";
import { useHydrateAtoms } from "jotai/react/utils";
import { ReactNode, useMemo } from "react";
import {
  countryAtom,
  organizationDiscountAtom,
  quantityAtom,
  unitPriceAtom,
} from "./atoms";

interface OrderHydrationProps {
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
}: Omit<OrderHydrationProps, "children"> & { children: ReactNode }) {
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
  // Create a new store when unitPrice changes (i.e., different course)
  const store = useMemo(() => createStore(), [unitPrice]);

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
