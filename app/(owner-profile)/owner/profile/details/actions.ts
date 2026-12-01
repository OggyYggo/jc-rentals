"use server";

import { revalidatePath } from "next/cache";
import { normalizeContactPhone } from "@/lib/contact/schema";
import { createClient } from "@/lib/supabase/server";

export async function saveOwnerContact(name: string, phone: string) {
  if (typeof name !== "string" || typeof phone !== "string") return { ok: false };
  const fullName = name.trim();
  const mobile = normalizeContactPhone(phone);
  if (!fullName || [...fullName].length > 80 || !mobile) return { ok: false };
  const db = await createClient();
  const { error } = await db.rpc("owner_update_contact", { p_full_name: fullName, p_phone: mobile });
  if (error) return { ok: false };
  revalidatePath("/owner/profile");
  revalidatePath("/owner/profile/details");
  return { ok: true, fullName, mobile };
}
