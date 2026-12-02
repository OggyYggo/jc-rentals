import { createAdminClient } from "@/lib/supabase/admin";
import { secretsMatch } from "@/lib/admin-alerts/mail";

export const maxDuration=60;
type RetentionRow={id:string;selfie_path:string;reviewed_at:string|null};

export async function GET(request:Request){
  if(!secretsMatch(process.env.CRON_SECRET&&`Bearer ${process.env.CRON_SECRET}`,request.headers.get("authorization")))return Response.json({error:"unauthorized"},{status:401});
  const admin=createAdminClient();if(!admin)return Response.json({error:"server_not_configured"},{status:503});
  const cutoff=new Date(Date.now()-30*24*60*60*1000).toISOString();
  const {data:rows,error}=await admin.from("owner_applications").select("id,selfie_path,reviewed_at")
    .in("status",["approved","rejected","withdrawn"]).not("selfie_path","is",null).lte("reviewed_at",cutoff)
    .order("reviewed_at").limit(100);
  if(error)return Response.json({error:"retention_query_failed"},{status:500});
  let deleted=0;let failed=0;
  for(const row of (rows??[]) as RetentionRow[]){
    const expectedPrefix=`${row.id}/selfie_id/`;
    if(!row.selfie_path?.startsWith(expectedPrefix)||!/^selfie-id\.(jpg|jpeg|png|webp)$/i.test(row.selfie_path.slice(expectedPrefix.length))){failed++;continue;}
    const {error:removeError}=await admin.storage.from("owner-applications").remove([row.selfie_path]);
    if(removeError){failed++;continue;}
    const {data:recorded,error:recordError}=await admin.rpc("purge_owner_application_selfie",{p_application_id:row.id,p_expected_path:row.selfie_path});
    if(recordError||recorded!==true){failed++;continue;}
    deleted++;
  }
  return Response.json({deleted,failed,checked:rows?.length??0});
}
