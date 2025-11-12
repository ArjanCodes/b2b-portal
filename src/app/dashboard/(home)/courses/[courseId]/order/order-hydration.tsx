"use client";

import { useHydrateAtoms } from "jotai/react/utils";
import { ReactNode } from "react";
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

export function OrderHydration({
  children,
  unitPrice = 0,
  country = "NL",
  organizationDiscount = 0,
  quantity = 2,
}: OrderHydrationProps) {
  useHydrateAtoms([
    [organizationDiscountAtom, organizationDiscount],
    [unitPriceAtom, unitPrice],
    [countryAtom, country],
    [quantityAtom, quantity],
  ] as const);

  return <>{children}</>;
}
