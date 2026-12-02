---
layout: null
permalink: /sw.js
---
{%- comment -%}
  Service worker de tmb.podpacer.cc : le roadbook, la checklist et les hébergements (4 langues) restent
  lisibles sans réseau, et le site s'installe comme une application (manifest.webmanifest).
  Jekyll injecte la version (heure de build : chaque déploiement crée un nouveau cache) et la liste des pages.
{%- endcomment -%}
{%- capture page_list -%}
{%- for p in site.pages -%}
{%- if p.url contains '/assets/' -%}{%- continue -%}{%- endif -%}
{%- assign last = p.url | slice: -1, 1 -%}
{%- assign ext = p.url | slice: -5, 5 -%}
{%- if last == '/' or ext == '.html' -%}{{ p.url }}|{%- endif -%}
{%- endfor -%}
{%- for f in site.static_files -%}
{%- if f.extname == '.html' -%}{%- unless f.relative_path contains '/assets/' -%}{{ f.relative_path }}|{%- endunless -%}{%- endif -%}
{%- endfor -%}
{%- endcapture -%}
{%- assign page_urls = page_list | split: '|' | uniq | sort -%}
/* tmb.podpacer.cc — service worker (généré par Jekyll à partir de sw.js). */
'use strict';
const VERSION = '{{ site.time | date: "%Y%m%d%H%M%S" }}';
const PRECACHE = 'tmb-precache-' + VERSION;   // pages + habillage, renouvelé à chaque déploiement
const RUNTIME = 'tmb-runtime-v1';              // images vues en ligne (photos, cartes), conservées d'un déploiement à l'autre
const FONTS = 'tmb-fonts-v1';                  // Google Fonts (réponses opaques acceptées)

const PAGES = [
{%- for u in page_urls %}
  {{ u | jsonify }},
{%- endfor %}
];
const ASSETS = [
  '/manifest.webmanifest',
  '/assets/kit/podpacer-kit.css',
  '/assets/kit/podpacer-kit.js',
  '/assets/css/site.css',
  '/assets/css/checklist.css',
  '/assets/js/site.js',
  '/assets/js/checklist.js',
  '/assets/images/favicon.png',
  '/assets/images/apple-touch-icon.png',
  '/assets/images/icon-192.png',
  '/assets/images/icon-512.png',
  '/assets/images/icon-maskable-512.png',
  '/assets/images/tmb.png',
  '/assets/images/profil.png',
  '/assets/images/carte_tour_nuits.png',
];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,400&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap';
const NETWORK_TIMEOUT = 4000;   // réseau de montagne capricieux : au-delà, on sert la copie locale

// Installation : tout précharger (sans le cache HTTP, pour ne pas figer une ancienne version).
// Une ressource en échec n'empêche pas l'installation : elle sera mise en cache à la prochaine visite.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE);
    await Promise.allSettled([...PAGES, ...ASSETS].map(async (url) => {
      const res = await fetch(new Request(url, { cache: 'reload' }));
      if (res.ok) await cache.put(url, res);
    }));
    try { const fonts = await caches.open(FONTS); if (!(await fonts.match(FONT_CSS))) await fonts.add(FONT_CSS); } catch (e) { /* hors ligne à l'installation */ }
    await self.skipWaiting();
  })());
});

// Activation : supprimer les caches des versions précédentes et prendre la main sur les onglets ouverts
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [PRECACHE, RUNTIME, FONTS];
    for (const key of await caches.keys()) if (key.startsWith('tmb-') && !keep.includes(key)) await caches.delete(key);
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.disable(); } catch (e) { /* facultatif */ } }
    await self.clients.claim();
  })());
});

// Ressources déjà chargées par la page avant que le service worker ne la contrôle (polices, images)
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  event.waitUntil(Promise.allSettled(data.urls.slice(0, 80).map(async (url) => {
    const u = new URL(url);
    const isFont = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
    if (!isFont && u.origin !== self.location.origin) return;
    const cache = await caches.open(isFont ? FONTS : RUNTIME);
    if (await caches.match(url)) return;
    const res = await fetch(url, isFont ? { mode: u.hostname === 'fonts.gstatic.com' ? 'cors' : 'cors' } : {});
    if (res.ok || res.type === 'opaque') await cache.put(url, res);
  })));
});

// Adresses équivalentes d'une même page (GitHub Pages sert /hebergements et /hebergements.html, /en et /en/)
function candidates(url) {
  const p = url.pathname;
  const out = [p];
  if (p.endsWith('/')) out.push(p + 'index.html');
  else if (p.endsWith('/index.html')) out.push(p.slice(0, -10));
  else if (!p.endsWith('.html')) out.push(p + '.html', p + '/');
  return out;
}
async function fromCache(url) {
  for (const c of candidates(url)) {
    const hit = await caches.match(c, { ignoreSearch: true });
    if (hit) return hit;
  }
  return null;
}
function langHome(url) {
  const m = url.pathname.match(/^\/(en|es|it)(\/|$)/);
  return m ? '/' + m[1] + '/' : '/';
}

// Pages HTML : réseau d'abord (contenu à jour), copie locale si le réseau échoue ou traîne
async function page(request) {
  const url = new URL(request.url);
  const cache = await caches.open(PRECACHE);
  const network = fetch(request).then((res) => {
    if (res.ok && res.type === 'basic') cache.put(candidates(url)[0], res.clone());
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT, null));
  try {
    const res = await Promise.race([network, timeout]);
    if (res) return res;
  } catch (e) { /* hors ligne */ }
  const cached = await fromCache(url);
  if (cached) { network.catch(() => {}); return cached; }
  try { return await network; } catch (e) { /* toujours rien */ }
  return (await caches.match(langHome(url))) || new Response('<!doctype html><meta charset="utf-8"><title>TMB · hors ligne</title><p style="font:16px system-ui;padding:2rem">Hors ligne — offline. <a href="/">Roadbook</a></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// Ressources du site : cache d'abord ; les images vues sont gardées pour la prochaine fois (pas les GPX ni les PDF, trop lourds)
async function asset(request) {
  const hit = await caches.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  const path = new URL(request.url).pathname;
  if (res.ok && res.type === 'basic' && !/\.(gpx|pdf|docx)$/i.test(path)) {
    const cache = await caches.open(RUNTIME);
    cache.put(request, res.clone());
  }
  return res;
}

// Google Fonts : cache d'abord, réseau en complément (réponses opaques acceptées)
async function font(request) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { event.respondWith(font(request)); return; }
  if (url.origin !== self.location.origin) return;   // images externes (Wikimedia…) : réseau seulement
  if (url.pathname === '/sw.js') return;
  const isPage = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
  event.respondWith(isPage ? page(request) : asset(request));
});
