/**
 * CampusTrace — Performance benchmark: Trie prefix search vs. linear array scan.
 * - Synthetic names come from a seeded PRNG, so every run uses identical data.
 * - Times are measured with performance.now(); each query is repeated and the
 *   MEDIAN is reported. Nothing is hard-coded or estimated.
 * - Both methods must return the same set of IDs, otherwise the row is flagged.
 */
(function () {
  'use strict';
  const { Trie, normalize } = window.CT;

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const COLORS = ['black', 'blue', 'brown', 'green', 'grey', 'navy', 'orange', 'pink', 'purple', 'red', 'silver', 'white', 'yellow', 'golden'];
  const ITEMS = ['wallet', 'watch', 'water bottle', 'umbrella', 'pen', 'pencil', 'pendant', 'phone', 'charger', 'cable', 'keys',
    'headphones', 'earbuds', 'id card', 'notebook', 'calculator', 'laptop', 'mouse', 'usb drive', 'jacket', 'cap', 'scarf',
    'glasses', 'sunglasses', 'backpack', 'lunch box', 'textbook', 'ring', 'bracelet', 'power bank', 'tablet', 'stylus'];
  const BRANDS = ['', '', 'pro', 'mini', 'max', 'lite', 'plus', 'x'];

  function generate(n, seed) {
    const rnd = mulberry32(seed || 2026);
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const c = COLORS[Math.floor(rnd() * COLORS.length)];
      const it = ITEMS[Math.floor(rnd() * ITEMS.length)];
      const b = BRANDS[Math.floor(rnd() * BRANDS.length)];
      const tag = rnd() < 0.5 ? ' ' + Math.floor(rnd() * 1000) : '';
      out[i] = { id: i, name: normalize(`${c} ${it}${b ? ' ' + b : ''}${tag}`) };
    }
    return out;
  }

  /** Baseline: inspect every record, comparing characters by hand. */
  function linearPrefix(records, prefix) {
    const ids = []; let chars = 0;
    const P = prefix.length;
    for (let i = 0; i < records.length; i++) {
      const name = records[i].name;
      if (name.length < P) { chars++; continue; }
      let ok = true;
      for (let j = 0; j < P; j++) { chars++; if (name.charCodeAt(j) !== prefix.charCodeAt(j)) { ok = false; break; } }
      if (ok) ids.push(records[i].id);
    }
    return { ids, chars, records: records.length };
  }

  const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const sameSet = (a, b) => { if (a.length !== b.length) return false; const s = new Set(a); return b.every(x => s.has(x)); };

  /**
   * Browsers coarsen performance.now() (Firefox: 1 ms, Chrome: ~5-100 µs), so one
   * fast call can measure as 0. Calibrate a repeat count so each trial lasts at
   * least ~2 ms, then report time PER CALL = trial time / repeats.
   */
  function timeIt(fn, trials) {
    let reps = 1, last;
    for (;;) {
      const t0 = performance.now();
      for (let k = 0; k < reps; k++) last = fn();
      const el = performance.now() - t0;
      if (el >= 2 || reps >= 4096) break;
      reps *= 2;
    }
    const times = [];
    for (let i = 0; i < trials; i++) {
      const t0 = performance.now();
      for (let k = 0; k < reps; k++) last = fn();
      times.push((performance.now() - t0) / reps);
    }
    return { median: median(times), result: last, reps };
  }

  const fmt = ms => (ms < 0.01 ? (ms * 1000).toFixed(1) + ' µs' : ms < 1 ? ms.toFixed(3) + ' ms' : ms.toFixed(2) + ' ms');
  const fmtN = n => n.toLocaleString('en-US');

  async function runAll(sizes, query, trials, onProgress) {
    const rows = [];
    for (const n of sizes) {
      onProgress && onProgress(`Generating ${fmtN(n)} records and building the Trie…`);
      await new Promise(r => setTimeout(r, 20));
      const data = generate(n, 2026);
      const tb = performance.now();
      const trie = new Trie();
      for (const r of data) trie.insert(r.name, r.id);
      const build = performance.now() - tb;
      // warm-up so the JIT compiles both paths before timing
      for (let i = 0; i < 3; i++) { trie.prefixIds(query); linearPrefix(data, query); }
      const t = timeIt(() => trie.prefixIds(query), trials);
      const l = timeIt(() => linearPrefix(data, query), trials);
      rows.push({
        n, build, trieMs: t.median, linMs: l.median,
        trieNodes: trie.nodeCount, trieVisited: t.result.visited,
        linChars: l.result.chars, results: t.result.ids.length, reps: t.reps,
        equal: sameSet(t.result.ids, l.result.ids)
      });
    }
    return rows;
  }

  /* ---------- chart: grouped bars, one axis (median ms), linear scale ---------- */
  function drawChart(svg, rows) {
    const W = 640, H = 300, m = { t: 20, r: 16, b: 48, l: 64 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.max(...rows.flatMap(r => [r.trieMs, r.linMs]), 1e-6);
    const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
    const y = v => m.t + ih - (v / nice) * ih;
    const gw = iw / rows.length, bw = Math.min(34, gw / 3);
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = nice * i / 4, yy = y(v);
      g += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}"/><text class="tick" x="${m.l - 8}" y="${yy}" dy="0.32em" text-anchor="end">${fmt(v)}</text>`;
    }
    rows.forEach((r, i) => {
      const cx = m.l + gw * i + gw / 2;
      const bar = (v, x, cls, name) => {
        const h = Math.max(1, m.t + ih - y(v));
        const yy = m.t + ih - h;
        const rr = Math.min(4, h / 2, bw / 2);
        return `<g class="bar-hit" tabindex="0"><title>${name} — ${fmtN(r.n)} records: median ${fmt(v)}</title>` +
          `<rect class="hit" x="${x - 4}" y="${m.t}" width="${bw + 8}" height="${ih}"/>` +
          `<path class="${cls}" d="M${x},${m.t + ih} V${yy + rr} Q${x},${yy} ${x + rr},${yy} H${x + bw - rr} Q${x + bw},${yy} ${x + bw},${yy + rr} V${m.t + ih} Z"/></g>`;
      };
      g += bar(r.trieMs, cx - bw - 1, 'bar trie', 'Trie') + bar(r.linMs, cx + 1, 'bar linear', 'Linear scan');
      g += `<text class="tick" x="${cx}" y="${H - m.b + 18}" text-anchor="middle">${fmtN(r.n)}</text>`;
    });
    g += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`;
    g += `<text class="axis-title" x="${m.l + iw / 2}" y="${H - 6}" text-anchor="middle">Records in dataset</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = g;
  }

  window.CT.initBenchmark = function () {
    const root = document.getElementById('bench-app');
    if (!root) return;
    const btn = root.querySelector('#bench-run'), status = root.querySelector('#bench-status');
    const tbody = root.querySelector('#bench-table tbody'), chart = root.querySelector('#bench-chart');
    const sample = root.querySelector('#bench-sample');
    sample.textContent = generate(6, 2026).map(r => r.name).join(' · ');
    btn.addEventListener('click', async () => {
      const sizes = [...root.querySelectorAll('input[name="bench-size"]:checked')].map(i => Number(i.value));
      const query = normalize(root.querySelector('#bench-query').value);
      const trials = Number(root.querySelector('#bench-trials').value);
      if (!sizes.length) { status.textContent = 'Select at least one dataset size.'; return; }
      if (!query) { status.textContent = 'Enter a prefix to search for.'; return; }
      btn.disabled = true;
      try {
        const rows = await runAll(sizes, query, trials, t => (status.textContent = t));
        tbody.innerHTML = rows.map(r => `<tr>
          <td>${fmtN(r.n)}</td><td>${fmt(r.build)}</td>
          <td><b>${fmt(r.trieMs)}</b></td><td><b>${fmt(r.linMs)}</b></td>
          <td>${r.trieMs > 0 ? (r.linMs / r.trieMs).toFixed(1) + '×' : 'n/a'}</td>
          <td>${fmtN(r.trieVisited)} nodes</td><td>${fmtN(r.linChars)} chars / ${fmtN(r.n)} records</td>
          <td>${fmtN(r.results)}</td><td>${fmtN(r.trieNodes)}</td>
          <td class="${r.equal ? 'ok' : 'bad'}">${r.equal ? '✓ identical' : '✗ mismatch'}</td></tr>`).join('');
        drawChart(chart, rows);
        const slower = rows.filter(r => r.trieMs > r.linMs).length;
        status.textContent = `Done: prefix “${query}”, ${trials} trials per method, median time per call shown (each trial repeats the call enough times to last ≥ 2 ms, so coarse browser timers do not round results to zero). ` +
          (slower ? `The linear scan was faster in ${slower} case(s) — expected for tiny datasets or very short/common prefixes where the Trie must traverse a large subtree.` :
            'Results depend heavily on the prefix: try “red water bottle” (selective) and then “b” (matches about a fifth of all records), where the linear scan is usually faster.') +
          ' Trie build time is a one-time cost the linear scan does not pay.';
      } finally { btn.disabled = false; }
    });
  };
  window.CT.bench = { generate, linearPrefix, runAll };
})();
