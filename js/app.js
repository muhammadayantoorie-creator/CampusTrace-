/**
 * CampusTrace — Dashboard + site behaviour.
 * Records live in LocalStorage. On every page load the Trie is REBUILT from the
 * active (not yet returned) records; all searching goes through the Trie.
 */
(function () {
  'use strict';
  const { Trie, normalize } = window.CT;
  const STORE_KEY = 'campustrace.records.v1';
  const SEQ_KEY = 'campustrace.seq.v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------------- demo data ---------------- */
  const DEMO = [
    ['pen', 'lost', 'Stationery', 'Main Library — 2nd floor reading hall', '2026-12-18', 'Blue ballpoint pen with a metal clip.'],
    ['pen', 'found', 'Stationery', 'Computer Lab 3', '2026-12-19', 'Black gel pen left near workstation 14.'],
    ['pencil', 'found', 'Stationery', 'Classroom B-204', '2026-12-19', 'Mechanical pencil, 0.5 mm, grey.'],
    ['pendant', 'lost', 'Accessories', 'Sports Ground — near the pavilion', '2026-12-17', 'Small silver pendant on a thin chain.'],
    ['phone', 'lost', 'Electronics', 'Cafeteria', '2026-12-20', 'Phone in a dark green case, cracked screen protector.'],
    ['charger', 'found', 'Electronics', 'Computer Lab 1', '2026-12-20', 'USB-C laptop charger, 65 W, white.'],
    ['wallet', 'lost', 'Personal', 'Main Library — ground floor', '2026-12-21', 'Brown leather wallet. Contains no cash, only cards.'],
    ['watch', 'found', 'Accessories', 'Sports Ground — basketball court', '2026-12-16', 'Black digital sports watch.'],
    ['water bottle', 'found', 'Personal', 'Classroom A-110', '2026-12-21', 'Steel water bottle with university sticker.'],
    ['keys', 'lost', 'Personal', 'Parking area — Gate 2', '2026-12-22', 'Bunch of three keys with a red key-ring.'],
    ['headphones', 'found', 'Electronics', 'Cafeteria — upper seating', '2026-12-22', 'Over-ear wireless headphones, black.'],
    ['id card', 'lost', 'Documents', 'Admin Block', '2026-12-23', 'Student ID card. Name hidden for privacy.']
  ];

  let records = [];
  let seq = 0;
  const byId = new Map();          // O(1) id -> record lookup after the Trie returns IDs
  const trie = new Trie();

  function nextId() { seq++; try { localStorage.setItem(SEQ_KEY, String(seq)); } catch (e) { } return 'CT-' + String(seq).padStart(4, '0'); }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(records)); }
    catch (e) { toast('Could not save: browser storage is unavailable or full. Changes last until reload.'); }
  }

  function seedDemo() {
    records = []; seq = 0;
    DEMO.forEach(([name, type, category, location, date, description]) => {
      records.push({ id: nextId(), name, type, category, location, date, description, status: 'active', created: Date.now() });
    });
    save();
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      seq = Number(localStorage.getItem(SEQ_KEY)) || 0;
      if (raw) records = JSON.parse(raw); else seedDemo();
      if (!Array.isArray(records)) seedDemo();
    } catch (e) { seedDemo(); }
    rebuild();
  }

  /** Rebuild the Trie from active records only. */
  function rebuild() {
    trie.clear(); byId.clear();
    for (const r of records) {
      byId.set(r.id, r);
      if (r.status === 'active') trie.insert(r.name, r.id);
    }
  }

  /* ---------------- dashboard UI ---------------- */
  const $ = s => document.querySelector(s);
  let filterType = 'all', filterStatus = 'active', activeSuggestion = -1;

  function stats() {
    const act = records.filter(r => r.status === 'active');
    $('#stat-lost').textContent = act.filter(r => r.type === 'lost').length;
    $('#stat-found').textContent = act.filter(r => r.type === 'found').length;
    $('#stat-returned').textContent = records.filter(r => r.status === 'returned').length;
    $('#stat-nodes').textContent = trie.nodeCount;
  }

  function currentResults() {
    const q = normalize($('#search-input').value);
    let list, info;
    if (q) {
      const t0 = performance.now();
      const { ids, visited } = trie.prefixIds(q);
      const ms = performance.now() - t0;
      // Trie returns IDs; records are fetched by hash lookup (no scan)
      list = ids.map(id => byId.get(id)).filter(Boolean);
      info = `Trie prefix search “<b>${esc(q)}</b>”: visited <b>${visited}</b> nodes, ${ids.length} report(s), ${ms < 0.01 ? '<0.01' : ms.toFixed(3)} ms.`;
      if (filterStatus === 'returned') info += ' Returned items are removed from the Trie, so a search covers active reports only.';
      if (filterStatus === 'returned') list = [];
    } else {
      list = records.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      info = 'Showing all reports. Start typing to search through the Trie.';
    }
    list = list.filter(r => (filterType === 'all' || r.type === filterType) &&
      (filterStatus === 'all' || r.status === filterStatus));
    return { list, info };
  }

  function renderList() {
    const { list, info } = currentResults();
    $('#search-info').innerHTML = info;
    const box = $('#report-list');
    if (!list.length) { box.innerHTML = `<div class="empty-state">No reports match these filters.</div>`; return; }
    box.innerHTML = list.map(r => `
      <article class="report ${r.type} ${r.status}" data-id="${esc(r.id)}">
        <div class="report-top">
          <span class="pill ${r.type}">${r.type === 'lost' ? 'Lost' : 'Found'}</span>
          ${r.status === 'returned' ? '<span class="pill returned">Returned</span>' : ''}
          <code class="rid">${esc(r.id)}</code>
        </div>
        <h4>${esc(r.name)}</h4>
        <p class="meta"><svg class="ic"><use href="#i-pin"/></svg>${esc(r.location)}</p>
        <p class="meta"><svg class="ic"><use href="#i-cal"/></svg>${esc(r.date)} · ${esc(r.category)}</p>
        ${r.description ? `<p class="desc">${esc(r.description)}</p>` : ''}
        <div class="report-actions">
          ${r.status === 'active' ? `<button class="btn sm ghost" data-act="return">Mark returned</button>` : ''}
          <button class="btn sm danger-ghost" data-act="delete">Delete</button>
        </div>
      </article>`).join('');
  }

  function renderSuggestions() {
    const q = normalize($('#search-input').value);
    const box = $('#suggestions');
    activeSuggestion = -1;
    if (!q) { box.hidden = true; return; }
    const { results } = trie.autocomplete(q, 8);
    if (!results.length) { box.innerHTML = `<li class="none">No item starts with “${esc(q)}”</li>`; box.hidden = false; return; }
    box.innerHTML = results.map(m => `<li role="option" data-word="${esc(m.word)}"><span><b>${esc(m.word.slice(0, q.length))}</b>${esc(m.word.slice(q.length))}</span><small>${m.ids.length} report${m.ids.length > 1 ? 's' : ''}</small></li>`).join('');
    box.hidden = false;
  }

  function refresh() { stats(); renderList(); }

  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function initDashboard() {
    load();
    const dateInput = $('#f-date');
    dateInput.value = new Date().toISOString().slice(0, 10);

    $('#report-form').addEventListener('submit', e => {
      e.preventDefault();
      const name = normalize($('#f-name').value);
      const location = $('#f-location').value.trim();
      if (!name) { toast('Please enter an item name.'); return; }
      if (name.length > 40) { toast('Item name must be 40 characters or fewer.'); return; }
      if (!location) { toast('Please enter the campus location.'); return; }
      const rec = {
        id: nextId(), name, type: document.querySelector('input[name="f-type"]:checked').value,
        category: $('#f-category').value, location, date: $('#f-date').value,
        description: $('#f-desc').value.trim().slice(0, 240), status: 'active', created: Date.now()
      };
      records.push(rec); byId.set(rec.id, rec);
      const res = trie.insert(rec.name, rec.id);
      save(); refresh();
      e.target.reset(); dateInput.value = new Date().toISOString().slice(0, 10);
      toast(`Saved ${rec.id}. Trie insert created ${res.created.length} new node(s).`);
    });

    const input = $('#search-input');
    $('#quick-search').addEventListener('submit', e => {
      e.preventDefault();
      input.value = normalize(e.currentTarget.querySelector('input').value);
      filterStatus = $('#filter-status').value = 'active';
      $('[data-filter-type="all"]').click();
      $('#suggestions').hidden = true;
      activeSuggestion = -1;
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'center' });
    });
    input.addEventListener('input', () => { renderSuggestions(); renderList(); });
    input.addEventListener('keydown', e => {
      if ($('#suggestions').hidden) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        renderSuggestions();
        if ($('#suggestions').hidden) return;
      }
      const items = [...document.querySelectorAll('#suggestions li[data-word]')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!items.length) return;
        activeSuggestion = (activeSuggestion + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((li, i) => li.classList.toggle('active', i === activeSuggestion));
      } else if (e.key === 'Enter' && activeSuggestion >= 0) {
        input.value = items[activeSuggestion].dataset.word; $('#suggestions').hidden = true; renderList();
      } else if (e.key === 'Escape') { $('#suggestions').hidden = true; }
    });
    $('#suggestions').addEventListener('mousedown', e => {
      const li = e.target.closest('li[data-word]'); if (!li) return;
      e.preventDefault(); input.value = li.dataset.word; $('#suggestions').hidden = true; renderList();
    });
    input.addEventListener('blur', () => setTimeout(() => ($('#suggestions').hidden = true), 120));

    document.querySelectorAll('[data-filter-type]').forEach(b => b.addEventListener('click', () => {
      filterType = b.dataset.filterType;
      document.querySelectorAll('[data-filter-type]').forEach(x => x.classList.toggle('on', x === b));
      renderList();
    }));
    $('#filter-status').addEventListener('change', e => { filterStatus = e.target.value; renderList(); });

    $('#report-list').addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]'); if (!btn) return;
      const id = btn.closest('.report').dataset.id; const rec = byId.get(id); if (!rec) return;
      if (btn.dataset.act === 'return') {
        const res = trie.remove(rec.name, rec.id);
        rec.status = 'returned'; save(); refresh(); renderSuggestions();
        toast(`${rec.id} returned. Removed from Trie, pruned ${res.pruned.length} node(s).`);
      } else if (btn.dataset.act === 'delete') {
        if (!confirm(`Delete report ${rec.id} (“${rec.name}”)?`)) return;
        const res = rec.status === 'active' ? trie.remove(rec.name, rec.id) : { pruned: [] };
        records = records.filter(r => r.id !== id); byId.delete(id);
        save(); refresh(); renderSuggestions();
        toast(`${id} deleted. Pruned ${res.pruned.length} node(s).`);
      }
    });

    $('#reset-demo').addEventListener('click', () => {
      if (!confirm('Replace all reports with the 12 demonstration reports?')) return;
      seedDemo(); rebuild(); $('#search-input').value = ''; refresh(); toast('Demonstration data restored.');
    });

    $('#visualize-search').addEventListener('click', () => {
      const q = normalize(input.value);
      if (!window.CT.viz) return;
      window.CT.viz.loadRecords(records.filter(r => r.status === 'active'));
      document.getElementById('visualizer').scrollIntoView({ behavior: 'smooth' });
      if (q) { document.getElementById('viz-input').value = q; setTimeout(() => window.CT.viz.opPrefix(q), 500); }
    });
    refresh();
  }

  /* ---------------- site chrome ---------------- */
  // Keep the five-report lesson independent of edits to the dashboard.
  function initExample() {
    const sample = new Trie();
    ['pen', 'pen', 'pencil', 'pendant', 'phone'].forEach((name, i) => sample.insert(name, i + 1));
    const buttons = [...document.querySelectorAll('#example-modes button')];
    const diagram = $('.hero-tree');
    const reasons = [
      'The path exists, but no report ends at “pe”.',
      'Two reports end at “pen”. Each has its own ID.',
      'Two pens, a pencil and a pendant start with “pen”.'
    ];
    function show(mode) {
      const word = mode === 0 ? 'pe' : 'pen';
      const count = mode === 2 ? sample.prefixIds(word).ids.length : sample.search(word).ids.length;
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === mode)));
      // Diagram order follows the pen path, its two endings, then phone.
      const edges = mode === 2 ? 10 : word.length;
      diagram.querySelectorAll('.e:not(.phone-edge)').forEach((e, i) => {
        e.classList.toggle('lit', i < edges);
      });
      diagram.querySelectorAll('.n').forEach((node, i) => {
        node.classList.toggle('lit', i > 0 && i <= edges);
      });
      $('#example-count').textContent = count + ' reports';
      $('#example-reason').textContent = reasons[mode];
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    show(2);
  }

  function initTheme() {
    let saved = null; try { saved = localStorage.getItem('campustrace.theme'); } catch (e) { }
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = saved || (prefersDark ? 'dark' : 'light');
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = t; try { localStorage.setItem('campustrace.theme', t); } catch (e) { }
    });
  }

  function initNav() {
    const nav = document.querySelector('.nav');
    const toggle = document.getElementById('nav-toggle');
    function setMenu(open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    document.addEventListener('click', e => {
      if (!nav.contains(e.target) || e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
      }
    });
    const links = [...nav.querySelectorAll('.nav-links a[href^="#"]')];
    const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const onScroll = () => {
      nav.classList.toggle('scrolled', window.scrollY > 10);
      let cur = null;
      for (const s of sections) if (s.getBoundingClientRect().top < 140) cur = s;
      links.forEach(a => a.classList.toggle('active', cur && a.getAttribute('href') === '#' + cur.id));
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.08 });
    els.forEach(e => io.observe(e));
  }

  function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach(group => {
      const tabs = group.querySelectorAll('[role="tab"]');
      tabs.forEach(tab => tab.addEventListener('click', () => {
        tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
      }));
    });
  }

  function initArchitecture() {
    const nodes = document.querySelectorAll('.arch-step');
    const detail = document.getElementById('arch-detail');
    nodes.forEach(n => n.addEventListener('click', () => {
      nodes.forEach(x => x.classList.toggle('on', x === n));
      detail.innerHTML = n.querySelector('template').innerHTML;
    }));
    if (nodes[0]) nodes[0].click();
  }

  function initTeam() {
    // Editable placeholders persist locally so the team can fill them in on the live site.
    document.querySelectorAll('[data-edit-key]').forEach(el => {
      const key = 'campustrace.team.' + el.dataset.editKey;
      const saved = localStorage.getItem(key);
      if (saved) el.textContent = saved;
      el.addEventListener('blur', () => localStorage.setItem(key, el.textContent.trim()));
    });
  }

  function initPresentation() {
    const frame = document.getElementById('deck-frame');
    document.getElementById('deck-fullscreen').addEventListener('click', () => {
      const el = frame; (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
      frame.contentWindow && frame.contentWindow.focus();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme(); initNav(); initReveal(); initTabs(); initArchitecture(); initPresentation();
    window.CT.viz = window.CT.initVisualizer();
    initDashboard(); initExample();
    window.CT.initBenchmark();
  });

  window.CT.app = { getRecords: () => records, trie };
})();
