// Avisos do Rachadores: Web Push com criptografia da RFC 8291 e VAPID (RFC 8292), so com Web Crypto.
// O texto nasce do que esta gravado no grupo, entao ninguem manda aviso inventado por aqui.
const SITE = 'https://rachadores-app.pages.dev', APP = SITE + '/';
const DB = 'https://firestore.googleapis.com/v1/projects/rachadores-d1db8/databases/(default)/documents/groups/';
const HOSTS = /^(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|updates\.push\.services\.mozilla\.com)$/;
const val = v => 'mapValue' in v ? obj(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'integerValue' in v ? +v.integerValue : 'nullValue' in v ? null : Object.values(v)[0];
const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val(v)]));
const read = async p => { const r = await fetch(DB + p); return r.ok ? obj((await r.json()).fields) : null };
const brl = c => 'R$\u00a0' + (Math.floor(c / 100) + '').replace(/\B(?=(\d{3})+$)/g, '.') + ',' + String(c % 100).padStart(2, '0');
const MIN = 6e4, seen = new Map();
let KEY;
// O par de chaves nasce aqui dentro na primeira vez e fica so no KV.
async function key(env) {
  if (KEY) return KEY;
  let j = await env.CHAVES.get('vapid', 'json');
  if (!j) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', k.privateKey);
    j = { kty, crv, x, y, d }; await env.CHAVES.put('vapid', JSON.stringify(j));
  }
  return KEY = j;
}
const bin = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const pub = j => b64([4, ...bin(j.x), ...bin(j.y)]), te = new TextEncoder(), cat = (...a) => new Uint8Array(a.flatMap(x => [...x]));
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
async function encrypt(text, p256dh, auth, my, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const ec = { name: 'ECDH', namedCurve: 'P-256' }, ua = bin(p256dh);
  my ||= await crypto.subtle.generateKey(ec, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', my.publicKey));
  const dh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, ec, false, []) }, my.privateKey, 256));
  const ikm = await hkdf(bin(auth), dh, cat(te.encode('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(te.encode(text), [2]));
  return cat(salt, [0, 0, 16, 0, 65], as, new Uint8Array(c));
}
async function vapid(jwk, aud) {
  const t = b64(te.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: APP })));
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)))}, k=${pub(jwk)}`;
}
const POKES = [x => `${x} te cutucou. Teu bicho já está suando.`, x => `${x} passou só para lembrar daquele Pix.`, x => `${x} jura que não está com pressa. Mas está.`, x => `A carteira de ${x} está com saudade de ti.`, x => `O Pix de ${x} está te esperando no portão.`];
// Dia do ano em Brasilia. Quem encerrou em 29/02 comemora em 28/02.
const dia = t => { const d = new Date(t - 108e5).toISOString().slice(5, 10); return d === '02-29' ? '02-28' : d }, ano = t => new Date(t - 108e5).getUTCFullYear();
const anos = (t, now) => t && dia(t) === dia(now) ? Math.max(0, ano(now) - ano(t)) : 0;
// Devolve [pessoa, texto] de cada um que deve receber.
function plan(g, k, by, id, item, now) {
  const M = g.members || {}, C = g.couples || {}, nm = i => C[i] ? `${M[C[i].a]?.name} e ${M[C[i].b]?.name}` : M[i]?.name || 'Alguém', out = [], me = nm(by);
  const fresh = (t, m) => t > now - m * MIN && t < now + 5 * MIN, wants = (i, l) => l.includes(M[i].aviso || 'tudo');
  if (k !== 'ano' && !M[by]) return null;
  const all = Object.keys(M).filter(i => i !== by);
  if (k === 'item') {
    const e = item?.log?.at(-1); if (!e || e.by !== by || !fresh(e.ts, 10)) return null;
    const has = (o, i) => Object.keys(o).find(x => x === i || C[x] && (C[x].a === i || C[x].b === i)), pay = item.type === 'payment', v = brl(item.cents);
    const f = Object.keys(item.paid)[0], t = Object.keys(item.split)[0];
    for (const i of all) {
      const s = has(item.split, i), p = has(item.paid, i);
      if (!wants(i, s || p ? pay ? ['tudo', 'meu', 'pago'] : ['tudo', 'meu'] : ['tudo'])) continue;
      let x;
      if (pay) x = e.act === 'apagou' ? `${me} cancelou o pagamento de ${v}.` : e.act === 'confirmou' ? `${me} confirmou que recebeu ${v}${p ? ' de ti' : ''}.` : s && item.pending ? `${nm(f)} disse que te pagou ${v}. Toca para confirmar.` : `${nm(f)} pagou ${v} para ${s ? 'ti' : nm(t)}.`;
      else {
        const a = { criou: 'lançou', mudou: 'mudou', apagou: 'apagou', voltou: 'recuperou', reverteu: 'voltou a versão de' }[e.act]; if (!a) return null;
        x = `${me} ${a} ${item.desc}, ${v}.` + (e.act === 'apagou' ? '' : s ? ` ${C[s] ? 'Parte de vocês' : 'Tua parte'}: ${brl(item.split[s])}.` : ' Tu não entrou nessa.');
      }
      out.push([i, x]);
    }
    return { out, tag: 'i' + id, ts: e.ts, i: id };
  }
  if (k === 'cutuca') {
    const c = g.cutuca?.[by + '_' + id]; if (!M[id] || id === by || !c || !fresh(c.ts, 3) || !wants(id, ['tudo', 'meu', 'pago'])) return null;
    return { out: [[id, POKES[(c.n | 0) % POKES.length](me)]], tag: 'cutuca', ts: c.ts };
  }
  if (k === 'ano') {
    const y = anos(g.closed?.ts, now); if (!y) return null;
    return { out: Object.keys(M).filter(i => wants(i, ['tudo', 'meu', 'pago'])).map(i => [i, `Faz ${y} ${y > 1 ? 'anos' : 'ano'} desse rolê. Vem ver as medalhas e a foto da turma.`]), tag: 'ano', ts: g.closed.ts + y };
  }
  if (k === 'teste') return { out: [[by, 'Avisos ligados neste aparelho.']], tag: 'teste', ts: Math.floor(now / 15e3) };
  return null;
}
async function manda(env, g, gr, p, k) {
  const jwk = await key(env), jwt = {}, dead = [], subs = p.out.flatMap(([m, txt]) => Object.entries(gr.members[m].push || {}).slice(0, 4).map(([s, x]) => ({ m, s, x, txt }))).slice(0, 40);
  let n = 0; const st = [];
  await Promise.all(subs.map(async ({ m, s, x, txt }) => {
    try {
      if (!HOSTS.test(new URL(x.e).hostname)) return;
      const aud = new URL(x.e).origin, body = await encrypt(JSON.stringify({ t: gr.name, b: txt, k, tag: p.tag, h: `#g=${g}` + (p.i ? '&i=' + p.i : '') }), x.p, x.a);
      const q = await fetch(x.e, { method: 'POST', body, headers: { Authorization: await (jwt[aud] ??= vapid(jwk, aud)), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' } }); st.push(q.status);
      if (q.ok) n++; else if (q.status === 404 || q.status === 410) dead.push([m, s]);
    } catch (e) { st.push(String(e).slice(0, 80)) }
  }));
  return { n, dead, st };
}
export default {
  // Todo dia de manha: grupos encerrados nesta data em outros anos.
  async scheduled(ev, env) {
    const now = Date.now(), l = await env.CHAVES.list({ prefix: `ano:${dia(now)}:` });
    for (const { name } of l.keys.slice(0, 15)) { const g = name.split(':')[2], gr = await read(g), p = gr && plan(gr, 'ano', '', '', null, now); if (!gr) await env.CHAVES.delete(name); if (p) await manda(env, g, gr, p, 'ano') }
  },
  async fetch(req, env) {
    const h = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' }, J = (o, s = 200) => Response.json(o, { status: s, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { headers: h });
    const u = new URL(req.url);
    try {
      if (req.method === 'GET' && u.pathname === '/chave') return J({ chave: pub(await key(env)) });
      if (req.method !== 'POST' || u.pathname !== '/avisar') return J({ erro: 'nada aqui' }, 404);
      if (req.headers.get('origin') !== SITE) return J({ erro: 'origem' }, 403);
      const b = JSON.parse((await req.text()).slice(0, 1000)), { g, k, by } = b, id = String(b.id || '');
      if (!/^[a-z0-9]{20,64}$/.test(g) || !/^[\w-]{1,64}$/.test(by) || !/^[\w-]{0,80}$/.test(id)) return J({ erro: 'pedido' }, 400);
      const [gr, it] = await Promise.all([read(g), k === 'item' ? read(`${g}/items/${id}`) : null]); if (!gr) return J({ erro: 'grupo' }, 404);
      if (k === 'ano') return J({ n: 0 });
      if (k === 'niver') { const t = gr.closed?.ts; if (t && t > Date.now() - 6e5 && gr.members?.[by]) await env.CHAVES.put(`ano:${dia(t)}:${g}`, '1'); return J({ n: 0 }) }
      const now = Date.now(), p = plan(gr, k, by, id, it, now); if (!p) return J({ n: 0 });
      const once = [g, k, by, id, p.ts].join(); if (seen.has(once)) return J({ n: 0 }); seen.set(once, now); if (seen.size > 500) seen.clear();
      return J(await manda(env, g, gr, p, k));
    } catch (e) { return J({ erro: String(e).slice(0, 120) }, 500) }
  }
};
