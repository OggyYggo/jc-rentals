import "server-only";
import { z } from "zod";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

async function removeFiles(admin: AdminClient, files: { bucket_id: string; name: string }[]) {
  const byBucket = new Map<string, string[]>();
  for (const { bucket_id, name } of files) {
    const paths = byBucket.get(bucket_id);
    if (paths) paths.push(name);
    else byBucket.set(bucket_id, [name]);
  }
  await Promise.allSettled([...byBucket].map(([bucket, paths]) => admin.storage.from(bucket).remove(paths)));
}

const deletionJobs = z.array(z.object({
  owner_id: z.uuid(),
  files: z.array(z.object({
    bucket_id: z.enum(["owner-pages", "owner-qr", "topup-proofs", "owner-plan-proofs", "car-photos", "payment-proofs", "refund-proofs"]),
    name: z.string().min(1),
  })),
}));

export async function cleanOwnerDeletionJobs(admin: AdminClient, ownerId?: string) {
  const { data, error } = await admin.rpc("read_owner_deletion_jobs", { p_owner_id: ownerId });
  const result = deletionJobs.safeParse(data);
  if (error || !result.success) return null;

  let pending = 0;
  for (const job of result.data) {
    // Finalization checks the remaining objects even if a Storage request failed.
    await removeFiles(admin, job.files);
    const { data: finished } = await admin.rpc("finish_owner_deletion_job", { p_owner_id: job.owner_id });
    if (finished !== true) pending++;
  }
  return { processed: result.data.length, pending };
}

const customerFiles = z.array(z.object({
  customer_id: z.uuid(),
  bucket_id: z.enum(["customer-docs", "customer-selfies", "payment-proofs", "refund-proofs", "owner-applications"]),
  name: z.string().min(1),
}));

export async function cleanCustomerDeletionFiles(admin: AdminClient, customerId?: string) {
  const { data, error } = await admin.rpc("read_customer_deletion_files", { p_customer_id: customerId });
  const result = customerFiles.safeParse(data);
  if (error || !result.success) return null;
  if (!result.data.length) return { pending: false };

  await removeFiles(admin, result.data);
  const { data: finished } = await admin.rpc("finish_customer_deletion_files", { p_files: result.data });
  return { pending: finished !== true };
}
