import { notFound } from "next/navigation";
import { UploadPlayground } from "./upload-playground";

export const metadata = { title: "Upload slots (dev)", robots: { index: false, follow: false } };

/**
 * DEVELOPMENT ONLY — try every upload point before the admin dashboard exists
 * (Phase 7 places these same uploaders in the product, CMS and catalogue forms).
 */
export default function DevUploadsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <UploadPlayground />;
}
