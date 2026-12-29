const version='pages-73bdfbd96474e2'
const files=['./','./app.js','./art.js','./sync.js','./config.js','./app.webmanifest','./icon.png'].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 if(files.includes(e.request.url)&&e.request.method==='GET')e.respondWith(caches.open(version).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
}
