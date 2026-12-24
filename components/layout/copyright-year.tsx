import { cacheLife } from "next/cache";

/**
 * Current year for the footer. Reading the clock must happen inside a cached
 * function with Cache Components; it is refreshed daily.
 */
export async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}
