import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
export function pushStore() {
  const url = process.env.RETUERTO_PUSH_DB_URL;
  const secret = process.env.RETUERTO_PUSH_STORE_SECRET;
  const apiKey = process.env.RETUERTO_PUSH_DB_PUBLISHABLE_KEY;
  if (process.env.RETUERTO_PUSH_ENABLED !== '1' || !url || !secret || !apiKey || !process.env.RETUERTO_PUSH_DISPATCH_SECRET || !process.env.RETUERTO_PUSH_PUBLIC_KEY || !process.env.RETUERTO_PUSH_PRIVATE_KEY) return null;
  return async function call<T = unknown>(op: string, args: Record<string,unknown> = {}): Promise<{data:T|null;error:boolean}> {
    try {
      const response=await fetch(url.replace(/\/$/,'')+'/functions/v1/push-store',{method:'POST',headers:{'Content-Type':'application/json','apikey':apiKey,'x-push-store-secret':secret},body:JSON.stringify({op,...args}),cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok) return {data:null,error:true};
      const value=await response.json();
      return {data:value.data as T,error:false};
    } catch {return {data:null,error:true};}
  };
}
export const hash = (v: string) => createHash('sha256').update(v).digest('hex');
export const validSecret = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
