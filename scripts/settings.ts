/**
 * Shows or changes the checkout settings until Admin → Settings exists (Phase 11).
 *
 *   npm run settings                                         show them
 *   npm run settings -- cod=on cod-limit=25000 cod-fee=0     cash on delivery (rupees)
 *   npm run settings -- bank=on "bank-details=Bank, branch, name, account no."
 *   npm run settings -- gift=on gift-price=250
 *   npm run settings -- rate:Kandy=550 "rate:Nuwara Eliya=600"   delivery fee of a district
 *   npm run settings -- extra-kg=0                           added per kg over the first, every district
 */
import mongoose from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { getCheckoutSettings } from "@/lib/config/store-settings";
import { formatCents } from "@/lib/format";
import { DeliveryZone, Setting } from "@/models";
import { SL_DISTRICTS } from "@/models/_shared";

const onOff = (v: string) => {
  if (v !== "on" && v !== "off") throw new Error(`Use on or off, not “${v}”.`);
  return v === "on";
};
const rupees = (v: string) => {
  if (!/^\d+(\.\d{1,2})?$/.test(v)) throw new Error(`“${v}” is not an amount in rupees.`);
  return Math.round(Number(v) * 100);
};
const text = (v: string) => v.replace(/\\n/g, "\n").trim();

const OPTIONS: Record<string, [path: string, parse: (v: string) => unknown]> = {
  cod: ["payments.cod.enabled", onOff],
  "cod-limit": ["payments.cod.maxOrderCents", rupees],
  "cod-fee": ["payments.cod.feeCents", rupees],
  bank: ["payments.bankTransfer.enabled", onOff],
  "bank-details": ["payments.bankTransfer.instructions", text],
  gift: ["giftWrap.enabled", onOff],
  "gift-price": ["giftWrap.feeCents", rupees],
};

async function main() {
  const changes: Record<string, unknown> = {};
  const rates = new Map<(typeof SL_DISTRICTS)[number], number>();
  let extraKgCents: number | null = null;
  for (const arg of process.argv.slice(2)) {
    const at = arg.indexOf("=");
    if (arg.startsWith("rate:") && at > 0) {
      const name = arg.slice(5, at).trim();
      const district = SL_DISTRICTS.find((d) => d.toLowerCase() === name.toLowerCase());
      if (!district) throw new Error(`“${name}” is not a district. Use: ${SL_DISTRICTS.join(", ")}`);
      rates.set(district, rupees(arg.slice(at + 1)));
      continue;
    }
    if (arg.startsWith("extra-kg=")) {
      extraKgCents = rupees(arg.slice(at + 1));
      continue;
    }
    const option = Object.hasOwn(OPTIONS, arg.slice(0, at)) ? OPTIONS[arg.slice(0, at)] : null;
    if (at < 1 || !option)
      throw new Error(`Unknown setting “${arg}”. Use: ${Object.keys(OPTIONS).join(", ")}, rate:<district>, extra-kg`);
    changes[option[0]] = option[1](arg.slice(at + 1));
  }
  await connectDb();
  if (Object.keys(changes).length) {
    const r = await Setting.updateOne({ _id: "store" }, { $set: changes }, { runValidators: true });
    if (!r.matchedCount) throw new Error("No settings yet. Run npm run seed first.");
  }
  if (extraKgCents != null) await DeliveryZone.updateMany({}, { $set: { "standard.perExtraKgCents": extraKgCents } });
  for (const [district, baseCents] of rates) {
    const r = await DeliveryZone.updateOne({ district }, { $set: { "standard.baseCents": baseCents } });
    if (!r.matchedCount) throw new Error(`No delivery zone for ${district} yet. Run npm run seed first.`);
  }
  const s = await getCheckoutSettings();
  console.table({
    "Cash on delivery": s.cod.enabled ? "on" : "off",
    "· largest order": s.cod.maxOrderCents == null ? "no limit" : formatCents(s.cod.maxOrderCents),
    "· fee": formatCents(s.cod.feeCents),
    "Bank transfer": s.bankTransfer.enabled ? "on" : "off (needs bank=on and bank-details)",
    "Gift wrap": s.giftWrap.enabled ? `on, ${formatCents(s.giftWrap.feeCents)}` : "off",
    "Free delivery from": formatCents(s.freeThresholdCents),
  });
  const zones = await DeliveryZone.find().sort({ district: 1 }).lean();
  console.table(
    Object.fromEntries(
      zones.map((z) => [
        z.district,
        {
          "Delivery fee": formatCents(z.standard?.baseCents ?? 0),
          "Per extra kg": formatCents(z.standard?.perExtraKgCents ?? 0),
          Express: z.express?.available ? `+ ${formatCents(z.express.surchargeCents ?? 0)}` : "—",
          Arrives: z.standard?.etaDays,
        },
      ]),
    ),
  );
}

main()
  .catch((err) => {
    console.error("✗", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
