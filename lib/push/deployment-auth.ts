import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

const issuer = 'https://token.actions.githubusercontent.com';
const audience = 'https://retuerto-sport-lab.vercel.app/api/push/dispatch';
const repo = 'andonifernandezia-cyber/retuerto-sport-lab';
type Claims = Record<string,unknown>;
type Key = JsonWebKey & { kid?: string; alg?: string; use?: string };
let cache: {keys: Key[]; expires: number} | null = null;

async function githubKeys(force = false) {
  if (!force && cache && cache.expires > Date.now()) return cache.keys;
  const response = await fetch(issuer + '/.well-known/jwks', {cache:'no-store',signal:AbortSignal.timeout(5000),redirect:'error'});
  if (!response.ok) throw new Error('OIDC JWKS');
  const data = await response.json() as {keys:Key[]};
  if (!Array.isArray(data.keys)) throw new Error('OIDC keys');
  cache = {keys:data.keys,expires:Date.now()+300000};
  return cache.keys;
}
export function trustedClaims(c: Claims, now = Math.floor(Date.now()/1000)): boolean {
  return c.iss === issuer && c.aud === audience && c.repository_id === '1514072399' && c.repository === repo
    && c.workflow_ref === repo + '/.github/workflows/push-after-deploy.yml@refs/heads/main'
    && c.ref === 'refs/heads/main'
    && (c.event_name === 'repository_dispatch' || c.event_name === 'workflow_dispatch')
    && typeof c.exp === 'number' && c.exp > now && c.exp <= now+600
    && typeof c.iat === 'number' && c.iat <= now+30 && c.iat >= now-600
    && typeof c.nbf === 'number' && c.nbf <= now+30;
}
export async function validDeploymentToken(token: string): Promise<boolean> {
  if (token.length > 12000) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p))) return false;
    const [header,payload,signature] = parts;
    const h = JSON.parse(Buffer.from(header,'base64url').toString('utf8'));
    const c = JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    if (h.alg !== 'RS256' || typeof h.kid !== 'string' || !trustedClaims(c)) return false;
    let key = (await githubKeys()).find(k=>k.kid===h.kid);
    if (!key) key = (await githubKeys(true)).find(k=>k.kid===h.kid);
    if (!key || key.kty !== 'RSA' || (key.alg && key.alg!=='RS256') || (key.use && key.use!=='sig')) return false;
    return verify('RSA-SHA256',Buffer.from(header+'.'+payload),createPublicKey({key,format:'jwk'}),Buffer.from(signature,'base64url'));
  } catch {return false;}
}
