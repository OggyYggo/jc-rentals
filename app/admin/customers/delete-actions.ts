"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cleanCustomerDeletionFiles } from "@/lib/account-deletion-cleanup";
import { getAdminContext } from "@/lib/admin-context";
import { createAdminClient } from "@/lib/supabase/admin";

export async function permanentlyDeleteCustomer(id: string, confirmation: string): Promise<{ error: string } | { cleanupPending: boolean }> {
  if (!z.uuid().safeParse(id).success) return { error: "Customer profile not found." };
  const { supabase } = await getAdminContext();
  const { data, error } = await supabase.rpc("admin_purge_archived_customer", {
    p_customer_id: id, p_confirmation: confirmation,
  });
  if (error?.code === "42501") return { error: "Super administrator access required." };
  if (error?.code === "PGRST202") return { error: "Permanent deletion requires the latest customer database migration." };
  if (error) return { error: "Could not permanently delete the customer. Try again." };

  switch (data) {
    case "archive_required":
      return { error: "Archive this customer before permanently deleting the account." };
    case "confirmation_required":
      return { error: "Type DELETE to confirm permanent customer deletion." };
    case "owner_workspace":
      return { error: "This login still manages an owner workspace. Delete the workspace from Archived owners first." };
    case "deleted":
    case "missing": {
      for (const path of ["/admin/customers", "/admin/bookings", "/admin/payments", "/admin/owner-applications"]) revalidatePath(path);
      const admin = createAdminClient();
      const cleanup = admin ? await cleanCustomerDeletionFiles(admin, id).catch(() => null) : null;
      return { cleanupPending: !cleanup || cleanup.pending };
    }
    default:
      return { error: "Could not permanently delete the customer. Try again." };
  }
}
