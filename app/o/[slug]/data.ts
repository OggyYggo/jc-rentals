import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";
import type { PageProfile } from "@/lib/public-page";
import type { Review } from "@/lib/reviews/model";

type PublicPage = PageProfile & {
  trips: number | null;
  joined: string;
  rating_count: number;
  rating_avg: number | null;
  plan: string | null;
  reviews: Review[];
};

// Request memoization only. A lapse, moderation action or booking must take effect immediately.
export const readPage = cache(async (slug: string) => {
  const { data, error } = await createPublicServerClient().rpc("get_public_owner_page", { p_slug: slug });
  if (error) throw error;
  return data as PublicPage | null;
});
