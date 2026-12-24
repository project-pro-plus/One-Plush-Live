import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth/crypto";
import { sendBagReminders } from "@/lib/cart/reminders";
import { errorResponse, HttpError } from "@/lib/security/http";

/** Scheduled job (Authorization: Bearer CRON_SECRET), hourly: bag reminders to opted-in clients. */
export async function GET(req: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`))
      throw new HttpError(401, "Not allowed");
    return Response.json({ sent: await sendBagReminders() });
  } catch (err) {
    return errorResponse(err);
  }
}
