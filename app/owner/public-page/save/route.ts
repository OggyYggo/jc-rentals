import { processImage, limit } from "@/lib/public-page-image";
import { revalidatePath, revalidateTag } from "next/cache";
import { getOwnerContext } from "@/lib/owner-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MyPage } from "@/lib/public-page";

const fail = (message: string) => Response.json({ message }, { status: 400 });

export async function POST(request: Request) {
  if (
    request.headers.get("x-owner-page") !== "save" ||
    Number(request.headers.get("content-length")) > 2 * limit + 65536
  )
    return fail("Check your upload.");
  const { supabase, owner } = await getOwnerContext();
  const { data } = await supabase.rpc("owner_get_my_public_page");
  const page = data as MyPage;
  if (!page?.entitled) return fail("Page unavailable.");
  const form = await request.formData();
  const bucket = createAdminClient()?.storage.from("owner-pages");
  const uploaded: string[] = [],
    replaced: string[] = [];
  const paths = { avatar: page.avatar_path, cover: page.cover_path };
  let saved = false;
  try {
    for (const key of ["avatar", "cover"] as const) {
      const file = form.get(key);
      if (!(file instanceof File) || !file.size) continue;
      const bytes = await processImage(file, key === "avatar");
      if (!bytes || bytes.length > limit) return fail("Use a JPEG, PNG or WebP image up to 3 MB.");
      const path = owner.id + "/" + crypto.randomUUID() + ".webp";
      if (!bucket || (await bucket.upload(path, bytes, { contentType: "image/webp" })).error)
        return fail("Couldn’t upload your image. Try again.");
      uploaded.push(path);
      const old = paths[key];
      if (old) replaced.push(old);
      paths[key] = path;
    }
    const { error } = await supabase.rpc("owner_commit_page", {
      p_tagline: form.get("tagline"),
      p_about: form.get("about"),
      p_pickup_areas: form.getAll("area"),
      p_slug: form.get("slug"),
      p_is_published: page.is_published,
      p_avatar_path: paths.avatar,
      p_cover_path: paths.cover,
      p_version: form.get("version"),
    });
    if (error) return fail(error.code === "P0001" ? error.message : "Couldn’t save changes. Please retry.");
    saved = true;
    revalidateTag("owner-page-" + owner.id, { expire: 0 });
    for (const path of [
      "/owner/public-page",
      "/owner/promote",
      "/sitemap.xml",
      "/o/" + page.slug,
      "/o/" + form.get("slug"),
    ])
      revalidatePath(path);
    return Response.json({ ok: true });
  } finally {
    const remove = saved ? replaced : uploaded;
    if (remove.length && bucket) await bucket.remove(remove);
  }
}
