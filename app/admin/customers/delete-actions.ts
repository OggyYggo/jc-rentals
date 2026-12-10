"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin-context";
import { createAdminClient } from "@/lib/supabase/admin";

const reply = z.discriminatedUnion("status", [
  z.object({ status: z.enum(["deleted", "missing", "archive_required", "booking_history", "linked_records"]) }),
  z.object({
    status: z.literal("remove_documents"),
    documents: z.array(z.object({ bucket_id: z.enum(["customer-docs", "customer-selfies"]), name: z.string() })),
  }),
]);

export async function permanentlyDeleteCustomer(id: string): Promise<{ error: string } | { deleted: true }> {
  if (!z.uuid().safeParse(id).success) return { error: "Customer profile not found." };
  const { supabase } = await getAdminContext();
  const admin = createAdminClient();
  const unavailable = { error: "Could not permanently delete the customer. Try again." };
  if (!admin) return unavailable;

  for (let batch = 0; batch < 3; batch++) {
    const { data, error } = await supabase.rpc("admin_delete_archived_customer", { p_customer_id: id });
    if (error?.code === "42501") return { error: "Super administrator access required." };
    if (error?.code === "PGRST202") return { error: "Permanent deletion requires the latest customer database migration." };
    const parsed = reply.safeParse(data);
    if (error || !parsed.success) return unavailable;

    switch (parsed.data.status) {
      case "deleted":
      case "missing":
        revalidatePath("/admin/customers");
        return { deleted: true };
      case "archive_required":
        return { error: "Archive this customer before permanently deleting the account." };
      case "booking_history":
        return { error: "This customer has booking history. Keep the account archived." };
      case "linked_records":
        return { error: "This customer has linked records that prevent permanent deletion." };
      case "remove_documents": {
        const documents = parsed.data.documents;
        const removals = await Promise.all((["customer-docs", "customer-selfies"] as const).map(bucket => {
          const paths = documents.filter(doc => doc.bucket_id === bucket && doc.name.startsWith(`${id.toLowerCase()}/`))
            .map(doc => doc.name);
          return paths.length ? admin.storage.from(bucket).remove(paths) : null;
        }));
        if (removals.some(removal => removal?.error)) {
          return { error: "Some verification files could not be removed. Retry permanent deletion from Archived customers." };
        }
        break;
      }
    }
  }
  return { error: "Permanent deletion is in progress. Retry permanent deletion from Archived customers." };
}
