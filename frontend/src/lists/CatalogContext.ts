import { createContext, useContext } from "react";
import type { Catalog } from "./catalog";

export const CatalogContext = createContext<Catalog | null>(null);

export function useCatalog(): Catalog | null {
  return useContext(CatalogContext);
}
