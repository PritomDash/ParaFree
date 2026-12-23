// Bindings as seen from tests (cloudflare:test env): loose on purpose — the worker itself is typed in src/env.ts.
declare namespace Cloudflare { interface Env { [binding: string]: any } }
