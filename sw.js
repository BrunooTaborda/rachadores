// Guarda o app no aparelho para abrir sem internet.
const V='rachadores-1',BASE=['./','config.js','icon.png'];
const LIB=/^https:\/\/(www\.gstatic\.com\/firebasejs\/|fonts\.gstatic\.com\/|cdn\.jsdelivr\.net\/npm\/(tesseract|@tesseract))/;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(async c=>{
  await c.addAll(BASE);
  await Promise.allSettled(['app','firestore'].map(n=>c.add(`https://www.gstatic.com/firebasejs/13.5.1/firebase-${n}.js`)));
}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const keep=(req,res)=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(V).then(x=>x.put(req,c)).catch(()=>{})}return res};
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  // Arquivos com versao fixa: primeiro o que ja esta guardado.
  if(LIB.test(r.url))return e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>keep(r,x))));
  // O app em si: primeiro a internet, para sempre pegar a versao nova.
  if(u.origin===location.origin||u.host==='fonts.googleapis.com'){
    const key=r.mode==='navigate'?new Request('./'):r;
    e.respondWith(fetch(r).then(x=>keep(key,x)).catch(()=>caches.match(key,{ignoreSearch:true}).then(h=>h||Response.error())));
  }
});
