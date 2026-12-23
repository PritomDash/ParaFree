// Generates a web-push (VAPID) key pair. The PRIVATE key goes straight into the worker as a secret
// (`wrangler secret put VAPID_PRIVATE_JWK`, through stdin — never printed, never written to disk).
// The PUBLIC key is printed: it is public by design (browsers need it to subscribe); put it in wrangler.jsonc.
// Usage: node scripts/gen-vapid.mjs            (needs CLOUDFLARE_API_TOKEN set, like `wrangler deploy`)
//        node scripts/gen-vapid.mjs --server   (for the Oracle server: writes the private key to ./vapid-private.jwk, mode 600)
import { webcrypto } from 'node:crypto';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = Buffer.from(await webcrypto.subtle.exportKey('raw', publicKey)).toString('base64url');
const jwk = JSON.stringify(await webcrypto.subtle.exportKey('jwk', privateKey));

if (process.argv.includes('--server')) {
  writeFileSync('vapid-private.jwk', jwk, { mode: 0o600 });
  console.log('Private key written to ./vapid-private.jwk (keep it out of git).');
} else {
  await new Promise((resolve, reject) => {
    const p = spawn('npx', ['wrangler', 'secret', 'put', 'VAPID_PRIVATE_JWK'], { stdio: ['pipe', 'inherit', 'inherit'], shell: true });
    p.stdin.end(jwk);
    p.on('exit', (c) => (c === 0 ? resolve() : reject(new Error('wrangler secret put failed: ' + c))));
  });
}
console.log('\nVAPID public key (public — put it in wrangler.jsonc vars.VAPID_PUBLIC_KEY):\n' + raw);
