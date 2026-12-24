import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { VitePWA } from 'vite-plugin-pwa';
const converterHeaders: Plugin = {
  name: 'converter-headers',
  configureServer(server) { server.middlewares.use((req, res, next) => { if ((req.url?.startsWith('/converter/')||req.url?.startsWith('/engines/writer/')||req.url?.startsWith('/engines/x2t/'))) { res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp'); } next(); }); },
  configurePreviewServer(server) { server.middlewares.use((req, res, next) => { if ((req.url?.startsWith('/converter/')||req.url?.startsWith('/engines/writer/')||req.url?.startsWith('/engines/x2t/'))) { res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp'); } next(); }); }
};
export default defineConfig({ plugins: [converterHeaders, VitePWA({strategies:"injectManifest",srcDir:"src/pwa",filename:"service-worker.ts",manifest:false,injectRegister:false,injectManifest:{globPatterns:["**/*.{js,mjs,css,html,svg,webmanifest,json,bcmap,wasm,woff,woff2,ttf,pfb,icc}"],globIgnores:["engines/writer/**","engines/x2t/**"],maximumFileSizeToCacheInBytes:12*1024*1024}})], build: { target: 'es2022', rollupOptions: { input: { main: resolve('index.html'), converter: resolve('converter/index.html') } } }, worker: { format: 'es' } });
