import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Setting } from "@/models/Content";

/**
 * Courier adapter (Section 7.7). Every courier offers the same three things, so the
 * rest of the shop never depends on one company's system.
 */
export type Shipment = { waybill: string | null; trackingUrl: string | null };
export interface CourierAdapter {
  readonly name: string;
  /** "manual": staff book the parcel with the courier and type the waybill in. */
  readonly mode: "manual" | "api";
  createShipment(order: { orderNumber: string }): Promise<Shipment>;
  getTracking(waybill: string): Promise<{ url: string | null }>;
  cancelShipment(waybill: string): Promise<{ cancelled: boolean; message: string }>;
}

async function template(): Promise<string | null> {
  await connectDb();
  const s = await Setting.findById("store").select("delivery.trackingUrlTemplate").lean();
  const t = s?.delivery?.trackingUrlTemplate?.trim();
  return t && /^https:\/\/[^\s]+\{waybill\}/.test(t) ? t : null;
}

/**
 * Pronto Lanka, manual mode. Pronto has no public booking API: parcels are booked in
 * Pronto's portal (or with the CSV from Admin → Orders → "Pronto sheet"), and the
 * waybill is typed into the order. If Pronto gives ONE PLUSH API access later, an
 * "api" adapter can replace this one without changing anything else.
 */
export const pronto: CourierAdapter = {
  name: "Pronto Lanka",
  mode: "manual",
  async createShipment() {
    return { waybill: null, trackingUrl: null };
  },
  async getTracking(waybill) {
    const t = waybill ? await template() : null;
    return { url: t ? t.replace("{waybill}", encodeURIComponent(waybill)) : null };
  },
  async cancelShipment() {
    return { cancelled: false, message: "Call Pronto Lanka to cancel the pickup." };
  },
};

export const courier: CourierAdapter = pronto;

/** Columns for Pronto's bulk booking sheet (also a packing list for the team). */
export const PRONTO_COLUMNS = [
  "Order No",
  "Receiver Name",
  "Receiver Phone",
  "Address Line 1",
  "Address Line 2",
  "City",
  "District",
  "Postal Code",
  "Landmark",
  "COD Amount (Rs.)",
  "Pieces",
  "Weight (kg)",
  "Description",
  "Remarks",
] as const;
