/* tmb.podpacer.cc — checklist interactive (checklist.html et ses traductions en/es/it).
   Même clé de stockage dans toutes les langues : les cases cochées (data-id identiques) sont partagées.
   Le thème est désormais géré par les réglages communs (podpacer-kit) ; libellés traduits dans le HTML. */
(function () {
  'use strict';
  var STORAGE_KEY = 'tmb-checklist-coudoux-v1';

  var checklist = document.getElementById('checklist');
  if (!checklist) return;
  var checkboxes = checklist.querySelectorAll('input[type="checkbox"]');
  var progressFill = document.getElementById('progress-fill');
  var progressCount = document.getElementById('progress-count');
  var progressTotal = document.getElementById('progress-total');
  var progressPercent = document.getElementById('progress-percent');
  var resetBtn = document.getElementById('reset-btn');
  var pdfBtn = document.getElementById('pdf-btn');

  // Ancres stables pour la palette de commandes (mêmes dans toutes les langues)
  checklist.querySelectorAll('.section[data-section]').forEach(function (section) {
    var h = section.querySelector('.section-title');
    if (h && !h.id) h.id = 'cl-' + section.getAttribute('data-section');
  });

  // ===== Export PDF via l'impression du navigateur (« Enregistrer en PDF ») =====
  if (pdfBtn) pdfBtn.addEventListener('click', function () { window.print(); });

  // ===== État de la checklist =====
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) {
      console.warn('TMB checklist: corrupted storage, resetting', e);
      return {};
    }
  }
  function saveState(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { console.error('TMB checklist: could not save', e); }
  }
  var state = loadState();

  function applyState() {
    checkboxes.forEach(function (cb) {
      var checked = !!state[cb.dataset.id];
      cb.checked = checked;
      cb.closest('.item').classList.toggle('checked', checked);
    });
    updateProgress();
  }

  function updateProgress() {
    var total = checkboxes.length, done = 0;
    checkboxes.forEach(function (cb) { if (cb.checked) done++; });
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (progressFill) progressFill.style.width = pct + '%';
    if (progressCount) progressCount.textContent = done;
    if (progressTotal) progressTotal.textContent = total;
    if (progressPercent) progressPercent.textContent = pct + '%';
    checklist.querySelectorAll('.section').forEach(function (section) {
      var boxes = section.querySelectorAll('input[type="checkbox"]');
      var checked = section.querySelectorAll('input[type="checkbox"]:checked');
      var badge = section.querySelector('[data-count]');
      if (badge) {
        badge.textContent = checked.length + ' / ' + boxes.length;
        badge.classList.toggle('complete', checked.length === boxes.length && boxes.length > 0);
      }
    });
  }

  checkboxes.forEach(function (cb) {
    cb.addEventListener('change', function () {
      if (cb.checked) state[cb.dataset.id] = true; else delete state[cb.dataset.id];
      saveState(state);
      cb.closest('.item').classList.toggle('checked', cb.checked);
      updateProgress();
    });
  });

  // Une autre page (autre langue, autre onglet) a modifié la checklist : on se resynchronise
  window.addEventListener('storage', function (e) { if (e.key === STORAGE_KEY) { state = loadState(); applyState(); } });

  if (resetBtn) resetBtn.addEventListener('click', function () {
    var done = Object.keys(state).length;
    if (done === 0) return;
    var msg = (resetBtn.getAttribute('data-confirm') || 'Reset?\n{n}').replace('{n}', done);
    if (!confirm(msg)) return;
    state = {};
    saveState(state);
    applyState();
  });

  applyState();
})();
