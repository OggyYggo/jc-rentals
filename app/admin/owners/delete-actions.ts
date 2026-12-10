"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin-context";
import { cleanOwnerDeletionJobs } from "@/lib/account-deletion-cleanup";
import { createAdminClient } from "@/lib/supabase/admin";

export async function permanentlyDeleteOwner(id: string, confirmation: string): Promise<{ error: string } | { cleanupPending: boolean }> {
  if (!z.uuid().safeParse(id).success) return { error: "Owner not found." };
  const { supabase } = await getAdminContext();
  const { data, error } = await supabase.rpc("admin_delete_archived_owner", {
    p_owner_id: id, p_confirmation: confirmation,
  });
  if (error?.code === "42501") return { error: "Super administrator access required." };
  if (error?.code === "PGRST202") return { error: "Permanent owner deletion requires the latest database migration." };
  switch (data) {
    case "archive_required":
      return { error: "Archive this owner before permanently deleting the workspace." };
    case "confirmation_required":
      return { error: "Type DELETE to confirm permanent owner deletion." };
    case "shared_workspace_records":
      return { error: "This owner's records are linked to another owner. Resolve those links before deleting the workspace." };
    case "missing":
      return { cleanupPending: false };
    case "queued": {
      for (const path of ["/admin/owners", "/admin/bookings", "/admin/payments", "/cars", "/"]) revalidatePath(path);
      const admin = createAdminClient();
      const cleanup = admin ? await cleanOwnerDeletionJobs(admin, id).catch(() => null) : null;
      if (cleanup?.pending === 0) revalidatePath("/admin/customers");
      return { cleanupPending: !cleanup || cleanup.pending > 0 };
    }
    default:
      return { error: "Could not permanently delete the owner. Try again." };
  }
}
