const prefix='ritm-shell-',cacheName=prefix+'__VERSION__'
const root=self.registration.scope
const assets=['','app.webmanifest','ritm-180.png','ritm-192.png','ritm-512.png'].map(p=>root+p)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const path=req.url.split('?')[0]
 if(req.mode==='navigate'&&(path===root||path===root+'index.html')){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   try{
    const live=await fetch(req,{cache:'no-store'})
    if(live.ok&&!live.redirected&&live.headers.get('content-type')?.includes('text/html')){
     await cache.put(root,live.clone()).catch(()=>{})
     return live
    }
    return (await cache.match(root))||live
   }catch{return (await cache.match(root))||Response.error()}
  })())
 }else if(assets.slice(1).includes(req.url)){
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(req))||fetch(req)))
 }
})
