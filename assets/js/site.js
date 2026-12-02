/* tmb.podpacer.cc — compléments propres au roadbook, chargé AVANT assets/kit/podpacer-kit.js (defer, dans l'ordre) :
   - reprise une seule fois de l'ancien thème mémorisé (localStorage « tmb-theme ») dans les préférences communes ;
   - tableaux Markdown défilants sur petit écran ;
   - ancres des hébergements et commandes de la palette (étapes, hébergements, pages, impression) ;
   - lecture hors ligne : enregistrement du service worker et indicateur « hors ligne ». */
(() => {
  'use strict';
  const S = window.PP_SITE || {};
  const T = S.t || {};
  const base = S.base || '';
  const root = document.documentElement;

  // ── 1. Migration du thème : « tmb-theme » (ancien site) → cookie partagé « pp_prefs » ──────────
  try {
    const old = localStorage.getItem('tmb-theme');
    if (old) {
      const hasPrefs = /(?:^|;\s*)pp_prefs=/.test(document.cookie) || localStorage.getItem('pp_prefs');
      if (!hasPrefs && (old === 'dark' || old === 'light')) {
        const v = JSON.stringify({ theme: old });
        const domain = /(^|\.)podpacer\.cc$/.test(location.hostname) ? '; domain=.podpacer.cc' : '';
        document.cookie = 'pp_prefs=' + encodeURIComponent(v) + '; path=/; max-age=31536000; SameSite=Lax' + domain + (location.protocol === 'https:' ? '; Secure' : '');
        localStorage.setItem('pp_prefs', v);
        root.setAttribute('data-theme', old);
      }
      localStorage.removeItem('tmb-theme');   // une seule fois
    }
  } catch (e) { /* stockage indisponible (navigation privée) */ }

  // ── 2. Tableaux Markdown : enveloppe défilante pour les petits écrans ───────────────────────────
  document.querySelectorAll('.doc table').forEach((t) => {
    const w = document.createElement('div'); w.className = 'table-wrap'; t.replaceWith(w); w.append(t);
  });

  // ── 3. Palette de commandes : étapes, hébergements, pages, impression ────────────────────────────
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const slug = (s) => clean(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const doc = document.querySelector('main .doc');

  // Hébergements : chaque ligne de tableau dont la 1re cellule porte un nom en gras devient une ancre (#h-nom)
  const lodging = [];
  if (S.ref === 'hebergements' && doc) {
    const used = {};
    let section = '';
    doc.querySelectorAll('h2, h3, tbody tr').forEach((n) => {
      if (n.tagName !== 'TR') { section = clean(n.textContent); return; }
      const name = n.querySelector('td:first-child strong');
      if (!name) return;
      let id = 'h-' + slug(name.textContent);
      if (used[id]) id += '-' + (++used[id]); else used[id] = 1;
      if (!n.id) n.id = id;
      lodging.push({ group: T.grp_lodging, label: clean(name.textContent), hint: section.split(/\s+:\s+|:\s/)[0].replace(/[^\p{L}\p{N})]+$/u, ''), href: '#' + n.id, keywords: clean(n.textContent) });
    });
    // Arrivée directe sur une ancre créée ici : le navigateur n'a pas pu s'y rendre avant ce script
    if (location.hash && location.hash.indexOf('#h-') === 0) {
      const tgt = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (tgt) requestAnimationFrame(() => tgt.scrollIntoView({ block: 'center' }));
    }
  }

  // Étapes du roadbook : les jours du plan (h3 de la section itinéraire) et du bilan réel (h4)
  function stages() {
    if (S.ref !== 'home' || !doc) return [];
    const out = [];
    const h2s = [...doc.querySelectorAll('h2')];
    const bilan = document.getElementById('bilan-du-tmb-juin-2026');
    const plan = h2s[h2s.indexOf(bilan) - 1];   // la section « Itinéraire jour par jour » précède le bilan
    let zone = null;
    doc.querySelectorAll('h2, h3[id], h4[id]').forEach((h) => {
      if (h.tagName === 'H2') { zone = h === plan ? 'plan' : h === bilan ? 'bilan' : null; return; }
      if (zone === 'plan' && h.tagName === 'H3') out.push({ group: T.grp_stages, label: clean(h.textContent), hint: T.nav_roadbook, href: '#' + h.id });
      if (zone === 'bilan' && h.tagName === 'H4') out.push({ group: T.grp_stages, label: clean(h.textContent), hint: T.nav_bilan, href: '#' + h.id });
    });
    return out;
  }

  function pages() {
    const all = [
      { ref: 'home', label: T.nav_roadbook, hint: T.cmd_roadbook_hint, href: base + '/' },
      { ref: 'bilan', label: T.nav_bilan, hint: T.cmd_bilan_hint, href: base + '/#bilan-du-tmb-juin-2026' },
      { ref: 'checklist', label: T.nav_checklist, hint: T.cmd_checklist_hint, href: base + '/checklist.html' },
      { ref: 'hebergements', label: T.nav_hebergements, hint: T.cmd_lodging_hint, href: base + '/hebergements.html' },
    ];
    return all.filter((p) => p.ref !== S.ref).map((p) => {
      // Sur le roadbook, « Bilan » est une section de la page : on y saute sans recharger
      if (p.ref === 'bilan' && S.ref === 'home') p.href = '#bilan-du-tmb-juin-2026';
      return { group: T.grp_pages, label: p.label, hint: p.hint, href: p.href };
    });
  }

  window.TMB = {
    commands() {
      const out = [...stages(), ...lodging, ...pages()];
      if (S.ref === 'checklist') out.unshift({ group: T.grp_pages, label: T.cmd_print, hint: T.cmd_print_hint, keywords: 'pdf print imprimer stampa imprimir', run: () => setTimeout(() => window.print(), 50) });
      return out;
    },
  };

  // ── 4. Hors ligne : service worker (cache des pages, styles, scripts, icônes) + indicateur ────────
  const badge = document.querySelector('[data-tmb-offline]');
  const showNet = () => { if (badge) badge.hidden = navigator.onLine !== false; };
  window.addEventListener('online', showNet);
  window.addEventListener('offline', showNet);
  showNet();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
        // Polices et images déjà chargées par cette page (avant que le service worker ne la contrôle) :
        // on les confie au cache d'exécution pour qu'elles soient là, elles aussi, sans réseau.
        const urls = performance.getEntriesByType('resource').map((r) => r.name)
          .filter((u) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u) || (u.indexOf(location.origin + '/assets/images/') === 0));
        if (reg.active && urls.length) reg.active.postMessage({ type: 'cache-urls', urls });
      }).catch(() => { /* pas de cache hors ligne : le site reste utilisable en ligne */ });
    });
  }
})();
