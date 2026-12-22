/// <reference lib="webworker" />
import {precacheAndRoute,matchPrecache,cleanupOutdatedCaches} from 'workbox-precaching';
import {registerRoute,NavigationRoute} from 'workbox-routing';
import {WRITER_CACHE} from './engine-manifest';
declare const self:ServiceWorkerGlobalScope & {__WB_MANIFEST:Array<{url:string;revision:string|null}>};
precacheAndRoute(self.__WB_MANIFEST);cleanupOutdatedCaches();
registerRoute(({url})=>url.origin===self.location.origin&&url.pathname.startsWith('/engines/writer/'),async({request})=>{const cache=await caches.open(WRITER_CACHE);const hit=await cache.match(request);const response=hit??await fetch(request);const headers=new Headers(response.headers);headers.set('Cross-Origin-Embedder-Policy','require-corp');headers.set('Cross-Origin-Resource-Policy','same-origin');const result=new Response(response.body,{status:response.status,statusText:response.statusText,headers});if(!hit&&result.ok)await cache.put(request,result.clone());return result;});
registerRoute(new NavigationRoute(async({url})=>{if(url.pathname.startsWith('/converter/')){const cached=await matchPrecache('/converter/index.html');const response=cached??await fetch('/converter/index.html');const headers=new Headers(response.headers);headers.set('Cross-Origin-Opener-Policy','same-origin');headers.set('Cross-Origin-Embedder-Policy','require-corp');return new Response(response.body,{status:response.status,headers});}return await matchPrecache('/index.html')??fetch('/index.html');}));
self.addEventListener('install',()=>{void self.skipWaiting();});self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
