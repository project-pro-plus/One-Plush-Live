import { TAGS } from "@/lib/catalog/tags";
import type { Touched } from "@/lib/orders/stock";

/** Refreshes the pages whose stock changed; listings only when something sold out or came back. */
export function refreshShelf(touched: Touched[], refresh: (tag: string) => void) {
  for (const t of touched) refresh(TAGS.product(t.slug));
  if (touched.some((t) => t.shelfChanged)) refresh(TAGS.products);
}
