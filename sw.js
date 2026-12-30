const version='seu-pages-v21'
const files=['./','./app.js?v=21','./art.js?v=21','./sync.js?v=21','./config.js?v=21','./app.webmanifest','./icon.png'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET')return
 const shell=u.origin+u.pathname===files[0]&&e.request.mode==='navigate'
 if(shell&&(u.searchParams.has('code')||u.searchParams.has('error'))){
  // A synthetic document keeps the navigation URL, without sending its code to the static host.
  e.respondWith((async()=>{
   const c=await caches.open(version)
   const html=await c.match(files[0])||await fetch(files[0],{cache:'no-store'})
   return new Response(await html.text(),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
  })())
 }else if(shell){
  e.respondWith((async()=>{
   const c=await caches.open(version)
   try{
    const r=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4500)})
    if(r.ok)return r
   }catch{}
   return (await c.match(files[0]))||Response.error()
  })())
 }else if(files.includes(e.request.url))e.respondWith(caches.open(version).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
}
