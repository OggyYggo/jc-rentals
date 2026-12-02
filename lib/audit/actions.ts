"use server";

import { z } from "zod";
import { getAdminContext } from "@/lib/admin-context";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordId } from "./filters";
import { entityHistory } from "./queries";
import { entities, type Entity } from "./types";

export async function loadEntityHistory(entity: Entity, id: string) {
  const { supabase } = await getAdminContext();
  if (!z.enum(entities).safeParse(entity).success || !recordId.safeParse(id).success) return null;
  return entityHistory(supabase, entity, id);
}

const documentNames = { selfie: "Selfie with ID", license: "Driver’s license", id: "ID", registration: "Vehicle registration" } as const;

export async function logDocumentView(entity: "customer" | "application", id: string, kind: keyof typeof documentNames) {
  const { supabase } = await getAdminContext();
  const error = { error: "Could not open the document. Please try again." };
  if (!z.uuid().safeParse(id).success || !Object.hasOwn(documentNames, kind)) return error;

  const admin = createAdminClient();
  if (!admin) return error;
  let path: string | null | undefined;
  let signedUrl: string | undefined;
  if (entity === "customer" && (kind === "license" || kind === "id")) {
    const { data } = await supabase.from("profiles").select("license_path,id_path").eq("id", id).eq("role", "customer").single();
    path = kind === "license" ? data?.license_path : data?.id_path;
    if (path?.startsWith(`${id}/`) && path.split("/").every(segment => segment && segment !== "." && segment !== "..")) {
      const { data: signed } = await admin.storage.from("customer-docs").createSignedUrl(path, 60, { download: true });
      signedUrl = signed?.signedUrl;
    }
  } else if (entity === "application") {
    const { data } = await supabase.from("owner_applications").select("license_path,id_path,orcr_path,selfie_path").eq("id", id).single();
    path = kind === "registration" ? data?.orcr_path : kind === "license" ? data?.license_path : kind === "id" ? data?.id_path : data?.selfie_path;
    if (path?.startsWith(`${id}/`) && path.split("/").every(segment=>segment&&segment!=="."&&segment!=="..")) {
      if(kind==="selfie"){
        const {error}=await supabase.rpc("admin_mark_owner_application_selfie_viewed",{p_application_id:id});
        if(error)return {error:error.message==="Selfie is unavailable."?"Selfie is unavailable.":"Could not audit the selfie view."};
      }
      const { data: signed } = await admin.storage.from("owner-applications").createSignedUrl(path, 60, { download: kind!=="selfie" });
      signedUrl = signed?.signedUrl;
    }
  }
  if (!signedUrl) return error;

  if(entity==="application"&&kind==="selfie")return signedUrl?{signedUrl}:error;
  const { error: logError } = await supabase.rpc("admin_log_event", {
    p_action: "document.viewed", p_entity_type: entity, p_entity_id: id,
    p_metadata: { document: documentNames[kind] },
  });
  return logError ? error : { signedUrl };
}
