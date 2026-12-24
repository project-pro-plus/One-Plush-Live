"use client";

import { createContext, use, useState, type ReactNode } from "react";
import type { PdpVariant } from "@/lib/catalog/types";

type Ctx = { variant: PdpVariant; select: (id: string) => void };
const VariantContext = createContext<Ctx | null>(null);

export function useVariant(): Ctx {
  const ctx = use(VariantContext);
  if (!ctx) throw new Error("useVariant must be used inside <VariantProvider>");
  return ctx;
}

/** The selected shade/size, shared by the gallery (variant image) and the buy box. */
export function VariantProvider({
  variants,
  defaultId,
  children,
}: {
  variants: PdpVariant[];
  defaultId: string;
  children: ReactNode;
}) {
  const [id, setId] = useState(defaultId);
  const variant = variants.find((v) => v.id === id) ?? variants[0];
  return <VariantContext value={{ variant, select: setId }}>{children}</VariantContext>;
}
