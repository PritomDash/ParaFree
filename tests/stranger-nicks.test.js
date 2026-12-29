// ✏️ Private nicknames (stranger-core/account.js NICK rules + stranger/js/nicks.js): only I see them, 30 characters,
// emoji allowed, no invisible / direction characters, the newest edit wins between my apps, offline edits sync later,
// the server's "no" (abuse filter) is respected, backups / the move code carry them (merged, never replaced).
// Run: node tests/stranger-nicks.test.js
(async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };
  globalThis.location = { hostname: 'localhost' };
  const A = await import('../stranger-core/account.js');
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('  ❌ FAIL: ' + n); } };
  ok('emoji + Bangla allowed', A.cleanNickname('  Rafi   😄 ') === 'Rafi 😄' && A.cleanNickname('রাফি ভাই') === 'রাফি ভাই');
  ok('30 characters fit, 31 do not', A.cleanNickname('a'.repeat(30)) === 'a'.repeat(30) && A.cleanNickname('a'.repeat(31)) === null);
  ok('an emoji counts as one character', A.cleanNickname('😄'.repeat(30)) === '😄'.repeat(30));
  ok('invisible / right-to-left tricks removed', A.cleanNickname('Ra\u202efi\u200b\u0007') === 'Rafi');
  ok('chat keys: link chat id or a public id; nothing else', A.okNickKey('lc:' + 'a'.repeat(24)) && A.okNickKey('p:AbC_-123xyz') && !A.okNickKey('lc:abc') && !A.okNickKey('x:abc') && !A.okNickKey('p:a b'));
  const m = A.mergeNicks({ 'p:aaaaaaaaaa': { n: 'Old', at: 1 }, 'p:bbbbbbbbbb': { n: 'Keep', at: 5 } }, { 'p:aaaaaaaaaa': { n: 'New', at: 2 }, 'p:bbbbbbbbbb': { n: 'Older', at: 4 }, 'bad': { n: 'x', at: 9 } });
  ok('merge: the newest edit wins, bad keys dropped', m['p:aaaaaaaaaa'].n === 'New' && m['p:bbbbbbbbbb'].n === 'Keep' && !m.bad);
  ok('merge: a removal (empty name) is an edit too', A.mergeNicks({ 'p:aaaaaaaaaa': { n: 'Rafi', at: 1 } }, { 'p:aaaaaaaaaa': { n: '', at: 2 } })['p:aaaaaaaaaa'].n === '');

  const N = await import('../stranger/js/nicks.js');
  const server = {}; let online = true, refuse = '';
  const api = async (p, b) => {
    if (!online) return null;
    if (b.op === 'get') return { ok: true, nicks: JSON.parse(JSON.stringify(server)) };
    if (refuse) return { ok: false, error: refuse };
    if (!server[b.key] || b.at > server[b.key].at) server[b.key] = { n: b.name, at: b.at };
    return { ok: true };
  };
  const k = N.keyPub('friendpub123');
  let calls = 0; N.onNicks(() => calls++);
  ok('set → shown and on my account', (await N.setNick(api, k, 'Rafi 😄')).ok && N.nickOf(k) === 'Rafi 😄' && server[k].n === 'Rafi 😄' && calls === 1);
  ok('saved with the chats on this device (backups / move code carry it)', JSON.parse(localStorage.getItem('stranger_nicks'))[k].n === 'Rafi 😄');
  refuse = 'abuse'; const r = await N.setNick(api, k, 'something rude');
  ok('the server says no (abuse filter) → nothing changes', r.ok === false && r.error === 'abuse' && N.nickOf(k) === 'Rafi 😄'); refuse = '';
  ok('too long → refused before sending', (await N.setNick(api, k, 'x'.repeat(31))).error === 'bad');
  online = false; await N.setNick(api, N.keyLc('b'.repeat(24)), 'Mitu');
  ok('offline: kept here', N.nickOf(N.keyLc('b'.repeat(24))) === 'Mitu' && !server[N.keyLc('b'.repeat(24))]);
  online = true; server[N.keyLc('c'.repeat(24))] = { n: 'From my other app', at: Date.now() };
  await N.syncNicks(api); await new Promise((r) => setTimeout(r, 20));
  ok('sync: the offline edit goes up, my other app’s name comes down', server[N.keyLc('b'.repeat(24))].n === 'Mitu' && N.nickOf(N.keyLc('c'.repeat(24))) === 'From my other app');
  ok('remove → back to the anonymous name', (await N.setNick(api, k, '')).ok && N.nickOf(k) === '');

  // vault: restoring a backup merges nicknames (a name set on this phone after the backup survives)
  const V = await import('../stranger/js/vault.js');
  ok('vault keeps stranger_nicks in the bundle (not local-only)', !/nicks/.test(String(V.LOCAL_ONLY || '')));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
