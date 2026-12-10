import { secretsMatch } from "@/lib/admin-alerts/mail";
import { cleanOwnerDeletionJobs } from "@/lib/owner-deletion-cleanup";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!secretsMatch(process.env.CRON_SECRET && `Bearer ${process.env.CRON_SECRET}`, request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const result = admin ? await cleanOwnerDeletionJobs(admin).catch(() => null) : null;
  if (!result) return Response.json({ error: "cleanup_unavailable" }, { status: 503 });
  return Response.json(result);
}
