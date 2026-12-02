/* tmb.podpacer.cc — bascule sombre / clair, mémorisée sous la même clé que checklist.html. */
(() => {
  'use strict';
  const root = document.documentElement, btn = document.getElementById('themeBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = next === 'light' ? '#f4f1ea' : '#14181c';
    try { localStorage.setItem('tmb-theme', next); } catch (e) { /* navigation privée */ }
  });
  // Tableaux Markdown : enveloppe défilante pour les petits écrans
  document.querySelectorAll('.doc table').forEach((t) => {
    const w = document.createElement('div'); w.className = 'table-wrap'; t.replaceWith(w); w.append(t);
  });
})();
