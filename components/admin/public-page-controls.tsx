import Link from "next/link";
import { revalidatePath, updateTag } from "next/cache";
import { getAdminContext } from "@/lib/admin-context";

export async function PublicPageControls({ id }: { id: string }) {
  const { supabase } = await getAdminContext();
  const { data: state, error } = await supabase.rpc("admin_page_state", { p_owner: id });
  if (error || !state) return <p>Public page controls unavailable.</p>;
  async function change(form: FormData) {
    "use server";
    const { supabase } = await getAdminContext();
    const { error } = form.has("override")
      ? await supabase.rpc("admin_page_override", { p_owner: id, p_enabled: !state.enabled })
      : await supabase.rpc("admin_set_public_page_published", {
          p_owner: id,
          p_published: !state.published,
          p_reason: form.get("reason"),
        });
    if (error) throw error;
    updateTag("owner-page-" + id);
    revalidatePath("/admin/owners/" + id);
    revalidatePath("/sitemap.xml");
    if (state.slug) revalidatePath("/o/" + state.slug);
  }
  return (
    <section className="space-y-3 rounded-xl border border-blue-100 bg-white p-5 text-sm">
      <h2 className="text-lg font-semibold">Public page</h2>
      {state.published && state.allowed && (
        <Link className="text-blue-800 underline" href={"/o/" + state.slug}>
          View public page
        </Link>
      )}
      <form action={change}>
        <button
          className="min-h-11 rounded-xl bg-blue-50 px-4 text-blue-900"
          name="override"
          role="switch"
          aria-checked={!!state.enabled}
        >
          Enable outside the plan · {state.enabled ? "On" : "Off"}
        </button>
      </form>
      {state.slug && (state.published || state.moderated) && (
        <form action={change} className="flex flex-wrap gap-2">
          <input
            required
            name="reason"
            placeholder="Reason (sent to owner)"
            aria-label="Reason"
            maxLength={250}
            pattern=".*\S.*"
            className="min-h-11 min-w-0 flex-1 rounded-xl border px-3 text-base"
          />
          <button className="min-h-11 rounded-xl bg-blue-800 px-4 text-white">
            {state.published ? "Unpublish page" : "Restore page"}
          </button>
        </form>
      )}
    </section>
  );
}
