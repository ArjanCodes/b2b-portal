"use client";

import { Provider, createStore } from "jotai";
import { useHydrateAtoms } from "jotai/react/utils";
import { ReactNode, useMemo } from "react";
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
  stripeProductId,
  children,
  unitPrice = 0,
  country = "NL",
  organizationDiscount = 0,
  quantity = 2,
}: OrderHydrationProps) {
  const store = useMemo(
    () => createStore(),
    [stripeProductId, country, organizationDiscount, quantity],
  );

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
