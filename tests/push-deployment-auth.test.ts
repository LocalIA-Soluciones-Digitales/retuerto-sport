import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { trustedClaims, validDeploymentToken } from '../lib/push/deployment-auth';

test('solo la identidad firmada del workflow autorizado puede lanzar el envío', async () => {
  const now = Math.floor(Date.now()/1000);
  const claims = {
    iss:'https://token.actions.githubusercontent.com',
    aud:'https://retuerto-sport-lab.vercel.app/api/push/dispatch',
    repository:'andonifernandezia-cyber/retuerto-sport-lab',
    repository_id:'1514072399',
    workflow_ref:'andonifernandezia-cyber/retuerto-sport-lab/.github/workflows/push-after-deploy.yml@refs/heads/main',
    ref:'refs/heads/main', event_name:'repository_dispatch',
    exp:now+300, iat:now, nbf:now,
  };
  assert.equal(trustedClaims(claims,now),true);
  assert.equal(trustedClaims({...claims,repository_id:'0'},now),false);
  assert.equal(trustedClaims({...claims,exp:now-1},now),false);
  assert.equal(trustedClaims({...claims,event_name:'pull_request'},now),false);
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'unit-test'})).toString('base64url');
  function token(values:object) {
    const data=header+'.'+Buffer.from(JSON.stringify(values)).toString('base64url');
    return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url');
  }
  const original=globalThis.fetch;
  globalThis.fetch=async () => Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'unit-test',alg:'RS256',use:'sig'}]});
  try {
    assert.equal(await validDeploymentToken(token(claims)),true);
    assert.equal(await validDeploymentToken(token({...claims,aud:'wrong'})),false);
    assert.equal(await validDeploymentToken(token(claims).replace(/\.[^.]+$/,'.AAAA')),false);
  } finally {globalThis.fetch=original;}
});
