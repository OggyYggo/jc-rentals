import { redirect } from "next/navigation";
import { getOwnerContext } from "@/lib/owner-context";
import { Editor } from "../editor";

export default async function EditPage() {
  const { supabase } = await getOwnerContext();
  const { data, error } = await supabase.rpc("owner_get_my_public_page");
  if (error) throw error;
  if (!data?.entitled) redirect("/owner/public-page");
  return <Editor key={data.updated_at} page={data} />;
}
