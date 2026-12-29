import { createClient } from "npm:@supabase/supabase-js@2.112.3";
const json = (body: unknown, status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
function equal(a:string,b:string) {
  if(a.length!==b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
Deno.serve(async req=>{
  if(req.method!=="POST") return json({error:"method"},405);
  const secret=req.headers.get("x-push-store-secret")??"";
  if(!/^[a-f0-9]{64}$/.test(secret)) return json({error:"unauthorized"},403);
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:config,error:authError}=await db.from("retuerto_push_config").select("secret_hash").eq("id",true).single();
  if(authError||!config||!equal(await hash(secret),config.secret_hash)) return json({error:"unauthorized"},403);
  const raw=await req.text();
  if(raw.length>1500000) return json({error:"too large"},413);
  let input;
  try {input=JSON.parse(raw);} catch {return json({error:"invalid"},400);}
  const {op,id,record,bucket,max,events,delivery,state,next_try}=input??{};
  let result;
  switch(op){
    case "rate": result=await db.rpc("retuerto_push_rate",{bucket_id:bucket,max_requests:max});break;
    case "status": result=await db.from("retuerto_push_installations").select("id").eq("id",id).maybeSingle();break;
    case "register": result=await db.from("retuerto_push_installations").upsert(record,{onConflict:"id"});break;
    case "remove": result=await db.from("retuerto_push_installations").delete().eq("id",id);break;
    case "ingest": result=await db.rpc("retuerto_push_ingest",{events});break;
    case "claim": result=await db.rpc("retuerto_push_claim");break;
    case "delivery": result=await db.from("retuerto_push_deliveries").update({state,...(next_try?{next_try}:{})}).eq("id",delivery);break;
    default: return json({error:"invalid operation"},400);
  }
  return result.error?json({error:"storage"},503):json({data:result.data});
});
