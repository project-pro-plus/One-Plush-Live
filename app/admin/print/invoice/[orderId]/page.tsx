import { Suspense } from "react";
import { PrintPage } from "@/app/admin/print/print-page";

export const metadata = { title: "Print invoice" };

export default function PrintInvoicePage(props: PageProps<"/admin/print/invoice/[orderId]">) {
  return (
    <Suspense fallback={null}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/admin/print/invoice/[orderId]">) {
  const [{ orderId }, sp] = await Promise.all([params, searchParams]);
  const width = typeof sp.width === "string" ? sp.width : "";
  return (
    <PrintPage
      kind="invoice"
      ids={[orderId]}
      unprinted={false}
      status=""
      width={width}
      path={`/admin/print/invoice/${orderId}`}
    />
  );
}
