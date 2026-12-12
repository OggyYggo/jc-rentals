"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getOwnerContext } from "@/lib/owner-context";
import type { MyPage } from "@/lib/public-page";

export async function checkSlug(slug: string) {
  const { supabase } = await getOwnerContext();
  const { data, error } = await supabase.rpc("owner_page_address", { p_slug: slug });
  return error ? "Couldn’t check. Try again." : String(data);
}

export async function togglePage(published: boolean) {
  const { supabase, owner } = await getOwnerContext();
  const { data } = await supabase.rpc("owner_get_my_public_page");
  const page = data as MyPage;
  if (!page?.entitled) return "Page unavailable";
  const { error } = await supabase.rpc("owner_save_public_page", {
    p_tagline: page.tagline,
    p_about: page.about,
    p_pickup_areas: page.pickup_areas,
    p_slug: page.slug,
    p_is_published: published,
  });
  if (error) return "Couldn’t update your page. Try again.";
  updateTag("owner-page-" + owner.id);
  revalidatePath("/owner/public-page");
  revalidatePath("/o/" + page.slug);
  revalidatePath("/sitemap.xml");
  return "";
}
