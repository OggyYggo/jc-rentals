import { secretsMatch } from "@/lib/admin-alerts/mail";
import { cleanCustomerDeletionFiles, cleanOwnerDeletionJobs } from "@/lib/account-deletion-cleanup";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!secretsMatch(process.env.CRON_SECRET && `Bearer ${process.env.CRON_SECRET}`, request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "cleanup_unavailable" }, { status: 503 });
  const [owners, customers] = await Promise.all([
    cleanOwnerDeletionJobs(admin).catch(() => null),
    cleanCustomerDeletionFiles(admin).catch(() => null),
  ]);
  return Response.json({ owners, customers }, { status: owners && customers ? 200 : 503 });
}
