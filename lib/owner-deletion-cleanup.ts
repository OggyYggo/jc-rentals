import "server-only";
import { z } from "zod";
import type { createAdminClient } from "@/lib/supabase/admin";

const deletionJobs = z.array(z.object({
  owner_id: z.uuid(),
  files: z.array(z.object({
    bucket_id: z.enum(["owner-qr", "topup-proofs", "owner-plan-proofs", "car-photos", "payment-proofs", "refund-proofs"]),
    name: z.string().min(1),
  })),
}));

export async function cleanOwnerDeletionJobs(admin: NonNullable<ReturnType<typeof createAdminClient>>, ownerId?: string) {
  const { data, error } = await admin.rpc("read_owner_deletion_jobs", { p_owner_id: ownerId });
  const result = deletionJobs.safeParse(data);
  if (error || !result.success) return null;

  let pending = 0;
  for (const job of result.data) {
    const byBucket = new Map<string, string[]>();
    for (const { bucket_id, name } of job.files) {
      const paths = byBucket.get(bucket_id);
      if (paths) paths.push(name);
      else byBucket.set(bucket_id, [name]);
    }
    // Finalization checks the remaining objects even if a Storage request failed.
    await Promise.allSettled([...byBucket].map(([bucket, paths]) => admin.storage.from(bucket).remove(paths)));
    const { data: finished } = await admin.rpc("finish_owner_deletion_job", { p_owner_id: job.owner_id });
    if (finished !== true) pending++;
  }
  return { processed: result.data.length, pending };
}
