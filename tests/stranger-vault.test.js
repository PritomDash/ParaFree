// 📲 Move my account v2 / password backup crypto (stranger/js/vault.js): the code → lookup id + AES key (PBKDF2), the bundle
// sealed in chunks and opened again; a wrong code / password can't open it; the server-side id never contains the code.
// Run: node tests/stranger-vault.test.js
(async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };
  globalThis.location = { hostname: 'localhost' };
  const V = await import('../stranger/js/vault.js'), { MOVE, newMoveCode } = await import('../stranger/js/account.js');
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
  const code = newMoveCode();
  const a = await V.moveKeys(code), b = await V.moveKeys(code), c = await V.moveKeys(newMoveCode());
  ok('the same code → the same lookup id on both phones', a.lookup === b.lookup && /^[0-9a-f]{64}$/.test(a.lookup));
  ok('another code → another lookup id', a.lookup !== c.lookup);
  ok('the lookup id does not contain the code', !a.lookup.toUpperCase().includes(code));
  const big = { kind: 'pf-account', v: 1, device: 'devdevdevdevdevdevdev1', lchats: {}, note: 'হ্যালো 👋 ' + require('crypto').randomBytes(900000).toString('base64') };
  const chunks = await V.sealChunks(big, a.key);
  ok('a large history goes in several chunks, each within the limit', chunks.length > 1 && chunks.every((x) => x.length <= MOVE.chunk && /^[A-Za-z0-9_-]+$/.test(x)));
  const back = await V.openChunks(chunks, b.key);
  ok('opened on the new phone: identical', back.note === big.note && back.device === big.device);
  ok('the ciphertext does not contain the message text', !chunks.join('').includes('হ্যালো'));
  let bad = false; try { await V.openChunks(chunks, c.key); } catch (_) { bad = true; }
  ok('a wrong code can\'t open it', bad);
  let cut = false; try { await V.openChunks(chunks.slice(0, -1), b.key); } catch (_) { cut = true; }
  ok('a missing chunk is detected (no half import)', cut);
  const file = JSON.parse(await (await V.backupFile({ kind: 'pf-account', v: 1, device: 'x', secret: 'my chats' }, 'correct horse')).text());
  ok('backup file: v2, encrypted', V.isBackup(file) && !JSON.stringify(file).includes('my chats'));
  ok('backup opens with the password', (await V.openBackup(file, 'correct horse')).secret === 'my chats');
  let wp = ''; try { await V.openBackup(file, 'wrong'); } catch (e) { wp = e.message; }
  ok('wrong password → bad_password', wp === 'bad_password');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e && e.stack); process.exit(1); });
