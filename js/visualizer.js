/**
 * CampusTrace — Interactive Trie Visualizer (SVG)
 * Draws the REAL Trie object (js/trie.js) and animates each operation as a
 * sequence of steps produced by walking actual TrieNode pointers.
 */
(function () {
  'use strict';
  const { Trie, normalize } = window.CT;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const COL_W = 62, ROW_H = 40, PAD = 34, R = 13;

  const DEMO_WORDS = ['pen', 'pen', 'pencil', 'pendant', 'phone', 'charger', 'wallet',
    'watch', 'water bottle', 'keys', 'headphones', 'id card'];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const glyph = ch => (ch === ' ' ? '␣' : ch);

  function emptyState() {
    return { current: null, visited: new Set(), matched: new Set(), created: new Set(), doomed: new Set(), failed: false };
  }
  function cloneState(s) {
    return { current: s.current, visited: new Set(s.visited), matched: new Set(s.matched),
      created: new Set(s.created), doomed: new Set(s.doomed), failed: s.failed };
  }

  class TrieVisualizer {
    constructor(root) {
      this.root = root;
      this.svg = root.querySelector('#viz-svg');
      this.msg = root.querySelector('#viz-message');
      this.log = root.querySelector('#viz-log');
      this.resultBox = root.querySelector('#viz-result');
      this.counters = {
        visited: root.querySelector('#viz-visited'), nodes: root.querySelector('#viz-nodes'),
        words: root.querySelector('#viz-words'), step: root.querySelector('#viz-step')
      };
      this.trie = new Trie();
      this.seq = 0;
      this.steps = []; this.index = -1; this.timer = null;
      this.speed = 650;
      this.state = emptyState();
      this.loadWords(DEMO_WORDS, 'S');
      this._bind();
    }

    /* ---------- data ---------- */
    loadWords(words, prefix) {
      this.trie.clear(); this.seq = 0;
      words.forEach(w => this.trie.insert(w, (prefix || 'V') + '-' + String(++this.seq).padStart(2, '0')));
      this._resetPlayback('Loaded ' + words.length + ' reports into the visualizer Trie.');
    }
    loadRecords(records) {
      this.trie.clear(); this.seq = 0;
      records.forEach(r => this.trie.insert(r.name, r.id));
      this._resetPlayback('Synced ' + records.length + ' active dashboard reports into the visualizer.');
    }

    /* ---------- layout ---------- */
    _layout() {
      const pos = new Map(); let leaf = 0; let maxDepth = 0;
      const place = (node, depth) => {
        maxDepth = Math.max(maxDepth, depth);
        const keys = [...node.children.keys()].sort();
        let y;
        if (!keys.length) { y = leaf++ * ROW_H; }
        else {
          const ys = keys.map(k => place(node.children.get(k), depth + 1));
          y = (ys[0] + ys[ys.length - 1]) / 2;
        }
        pos.set(node.uid, { x: depth * COL_W, y, node });
        return y;
      };
      place(this.trie.root, 0);
      return { pos, width: maxDepth * COL_W + PAD * 2 + 60, height: Math.max(1, leaf) * ROW_H + PAD * 2 - ROW_H + 30 };
    }

    render() {
      const { pos, width, height } = this._layout();
      const s = this.state;
      const svg = this.svg;
      svg.setAttribute('viewBox', `${-PAD} ${-PAD} ${width} ${height}`);
      svg.setAttribute('width', width); svg.setAttribute('height', height);
      let edges = '', nodes = '';
      pos.forEach(({ x, y, node }) => {
        if (node.parent) {
          const p = pos.get(node.parent.uid);
          const cls = ['edge'];
          if (s.visited.has(node.uid)) cls.push('is-visited');
          if (s.doomed.has(node.uid)) cls.push('is-doomed');
          const mx = (p.x + x) / 2, my = (p.y + y) / 2;
          edges += `<path class="${cls.join(' ')}" d="M${p.x + R},${p.y} C${mx},${p.y} ${mx},${y} ${x - R},${y}"/>`;
        }
      });
      pos.forEach(({ x, y, node }) => {
        const cls = ['node'];
        if (!node.parent) cls.push('is-root');
        if (node.isTerminal) cls.push('is-terminal');
        if (s.visited.has(node.uid)) cls.push('is-visited');
        if (s.matched.has(node.uid)) cls.push('is-matched');
        if (s.created.has(node.uid)) cls.push('is-created');
        if (s.doomed.has(node.uid)) cls.push('is-doomed');
        if (s.current === node.uid) cls.push(s.failed ? 'is-failed' : 'is-current');
        const label = node.parent ? glyph(node.char) : 'root';
        const title = node.parent ? `'${glyph(node.char)}'${node.isTerminal ? ' — end of word, IDs: ' + [...node.ids].join(', ') : ''}` : 'root node';
        nodes += `<g class="${cls.join(' ')}" transform="translate(${x},${y})"><title>${esc(title)}</title>` +
          (node.isTerminal ? `<circle class="ring" r="${R + 4}"/>` : '') +
          `<circle class="dot" r="${node.parent ? R : R + 5}"/>` +
          `<text class="lbl" dy="0.35em">${esc(label)}</text>` +
          (node.ids.size > 1 ? `<g class="badge" transform="translate(${R},${-R})"><circle r="8"/><text dy="0.35em">${node.ids.size}</text></g>` : '') +
          `</g>`;
      });
      svg.innerHTML = `<g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
      const st = this.trie.stats();
      this.counters.nodes.textContent = st.nodes;
      this.counters.words.textContent = st.words + ' / ' + st.refs;
      this.counters.visited.textContent = s.visited.size;
      this.counters.step.textContent = this.steps.length ? `${Math.max(0, this.index + 1)} / ${this.steps.length}` : '—';
      // keep the current node in view
      if (s.current != null && pos.has(s.current)) {
        const wrap = svg.parentElement; const p = pos.get(s.current);
        const left = p.x + PAD - wrap.clientWidth / 2, top = p.y + PAD - wrap.clientHeight / 2;
        wrap.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: 'smooth' });
      }
    }

    /* ---------- step builders (all walk real TrieNode pointers) ---------- */
    _pathSteps(text, steps, st, verb) {
      let node = this.trie.root;
      st.current = node.uid; st.visited.add(node.uid);
      steps.push({ state: cloneState(st), msg: `Start at the <b>root</b>. ${verb} “${esc(text)}” one character at a time.` });
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = node.children.get(ch);
        if (!next) {
          st.failed = true;
          steps.push({ state: cloneState(st), msg: `No child edge <code>'${glyph(ch)}'</code> under this node → the path breaks after ${i} character(s).` });
          return null;
        }
        node = next; st.current = node.uid; st.visited.add(node.uid);
        steps.push({ state: cloneState(st), msg: `Follow edge <code>'${glyph(ch)}'</code> (character ${i + 1} of ${text.length}). Prefix so far: “${esc(text.slice(0, i + 1))}”.` });
      }
      return node;
    }

    opSearch(word) {
      this._flush();
      const w = normalize(word); if (!w) return this._warn('Type a word first.');
      const steps = []; const st = emptyState();
      const node = this._pathSteps(w, steps, st, 'Exact-search');
      const result = this.trie.search(w);
      if (node && node.isTerminal) {
        st.matched.add(node.uid);
        steps.push({ state: cloneState(st), msg: `End-of-word marker present → <b>found</b>. Report IDs: ${[...node.ids].map(esc).join(', ')}.` });
      } else if (node) {
        steps.push({ state: cloneState(st), msg: `Path exists but this node is <b>not</b> an end-of-word marker → “${esc(w)}” is only a prefix, not a stored item.` });
      }
      this._start('Exact search', steps, result.found
        ? `<b>Found</b> “${esc(w)}” → ${result.ids.length} report(s): ${result.ids.map(esc).join(', ')}`
        : `<b>Not found</b>: “${esc(w)}”`, `O(L), L = ${w.length}`);
    }

    opPrefix(prefix) {
      this._flush();
      const p = normalize(prefix); if (!p) return this._warn('Type a prefix first.');
      const steps = []; const st = emptyState();
      const start = this._pathSteps(p, steps, st, 'Prefix-search');
      const matches = [];
      if (start) {
        steps.push({ state: cloneState(st), msg: `Prefix node reached in O(P) = ${p.length} steps. Now depth-first traverse its subtree to collect every terminal node.` });
        const stack = [[start, p]];
        while (stack.length) {
          const [cur, word] = stack.pop();
          st.current = cur.uid; st.visited.add(cur.uid);
          if (cur.isTerminal) {
            st.matched.add(cur.uid); matches.push({ word, ids: [...cur.ids] });
            steps.push({ state: cloneState(st), msg: `Terminal node → match “<b>${esc(word)}</b>” (${cur.ids.size} report${cur.ids.size > 1 ? 's' : ''}).` });
          } else if (cur !== start) {
            steps.push({ state: cloneState(st), msg: `Visit “${esc(word)}” — not an end of word, keep descending.` });
          }
          [...cur.children.keys()].sort().reverse().forEach(k => stack.push([cur.children.get(k), word + k]));
        }
        st.current = null;
        steps.push({ state: cloneState(st), msg: `Traversal complete: ${matches.length} word(s), ${matches.reduce((a, m) => a + m.ids.length, 0)} report reference(s).` });
      }
      const refs = matches.reduce((a, m) => a + m.ids.length, 0);
      this._start('Prefix search / autocomplete', steps, start
        ? `<b>${matches.length}</b> word(s), <b>${refs}</b> report(s): ` + matches.map(m => `<span class="chip">${esc(m.word)}${m.ids.length > 1 ? ' ×' + m.ids.length : ''}</span>`).join(' ')
        : `<b>No item</b> starts with “${esc(p)}”`, `O(P + V + R), P = ${p.length}`);
    }

    opInsert(word) {
      this._flush();
      const w = normalize(word); if (!w) return this._warn('Type an item name first.');
      const id = 'V-' + String(++this.seq).padStart(2, '0');
      const res = this.trie.insert(w, id);
      const created = new Set(res.created);
      const steps = []; const st = emptyState();
      let node = this.trie.root;
      st.current = node.uid; st.visited.add(node.uid);
      steps.push({ state: cloneState(st), msg: `Insert “${esc(w)}” as report <b>${id}</b>. Start at the root.` });
      for (let i = 0; i < w.length; i++) {
        node = node.children.get(w[i]);
        st.current = node.uid; st.visited.add(node.uid);
        if (created.has(node.uid)) st.created.add(node.uid);
        steps.push({ state: cloneState(st), msg: created.has(node.uid)
          ? `No edge <code>'${glyph(w[i])}'</code> existed → <b>create</b> a new node.`
          : `Edge <code>'${glyph(w[i])}'</code> already exists (shared prefix) → reuse it.` });
      }
      st.matched.add(node.uid);
      steps.push({ state: cloneState(st), msg: `Mark end of word and store ID <b>${id}</b> here (this node now holds ${node.ids.size} ID${node.ids.size > 1 ? 's' : ''}).` });
      this._start('Insertion', steps, `Inserted “${esc(w)}” as ${id}. New nodes created: <b>${created.size}</b>; reused: <b>${w.length - created.size}</b>.`, `O(L), L = ${w.length}`);
    }

    opDelete(word) {
      this._flush();
      const w = normalize(word); if (!w) return this._warn('Type the item name to delete.');
      const found = this.trie.search(w);
      if (!found.found) {
        const steps = []; const st = emptyState();
        const node = this._pathSteps(w, steps, st, 'Delete');
        if (node) steps.push({ state: cloneState(st), msg: 'Node exists but holds no report IDs → nothing to delete.' });
        return this._start('Deletion', steps, `<b>Nothing deleted</b>: “${esc(w)}” is not stored.`, 'O(L)');
      }
      const id = found.ids[0];
      const steps = []; const st = emptyState();
      const node = this._pathSteps(w, steps, st, 'Delete');
      // predict which nodes will be pruned (same rule the Trie uses)
      const doomed = [];
      let cur = node, idsLeft = node.ids.size - 1, kidsLeft = node.children.size;
      while (cur.parent && idsLeft === 0 && kidsLeft === 0) {
        doomed.push(cur.uid);
        const parent = cur.parent;
        idsLeft = parent.ids.size;
        kidsLeft = parent.children.size - 1;   // the doomed child no longer counts
        cur = parent;
      }
      st.matched.add(node.uid);
      steps.push({ state: cloneState(st), msg: `Remove report <b>${esc(id)}</b> from this terminal node (${node.ids.size - 1} ID(s) will remain).` });
      doomed.forEach(u => st.doomed.add(u));
      steps.push({ state: cloneState(st), msg: doomed.length
        ? `Walk back up: <b>${doomed.length}</b> node(s) have no IDs and no children → prune them. Stop at the first node still needed by another word.`
        : `No pruning: this node is still needed (it ${node.ids.size > 1 ? 'holds another report' : 'has children used by longer words'}).` });
      const last = { state: emptyState(), msg: '', commit: true };
      last.run = () => {
        const res = this.trie.remove(w, id);
        last.msg = `Deleted ${esc(id)}. Pruned ${res.pruned.length} node(s). Trie now has ${this.trie.nodeCount} nodes.`;
      };
      steps.push(last);
      this._start('Deletion', steps, `Removing report <b>${esc(id)}</b> (“${esc(w)}”) — nodes to prune: <b>${doomed.length}</b>.`, `O(L), L = ${w.length}`);
    }

    opTraverse() {
      this._flush();
      const steps = []; const st = emptyState(); const words = [];
      const dfs = (n, word) => {
        st.current = n.uid; st.visited.add(n.uid);
        if (n.isTerminal) { st.matched.add(n.uid); words.push(word); }
        steps.push({ state: cloneState(st), msg: n.parent ? (n.isTerminal ? `Output “<b>${esc(word)}</b>”.` : `Visit “${esc(word)}”.`) : 'Pre-order DFS from the root (children in alphabetical order).' });
        [...n.children.keys()].sort().forEach(k => dfs(n.children.get(k), word + k));
      };
      dfs(this.trie.root, '');
      this._start('Traversal', steps, `${words.length} stored words in alphabetical order: ` + words.map(w => `<span class="chip">${esc(w)}</span>`).join(' '), `O(N) nodes = ${this.trie.nodeCount}`);
    }

    /* ---------- player ---------- */
    _warn(text) { this.msg.innerHTML = `<span class="warn">${esc(text)}</span>`; }
    _resetPlayback(text) {
      this.pause(); this.steps = []; this.index = -1; this.state = emptyState();
      this.msg.innerHTML = esc(text || 'Ready.'); this.resultBox.innerHTML = '';
      this.render();
    }
    _flush() {
      // a deletion that was interrupted mid-animation is still applied to the Trie
      this.steps.forEach(s => { if (s.commit && !s.done) { s.run(); s.done = true; } });
    }
    _start(name, steps, resultHtml, complexity) {
      this.pause();
      this._flush();
      this.opName = name; this.steps = steps; this.index = -1; this.pendingResult = resultHtml;
      this.state = emptyState();
      this.log.innerHTML = '';
      this.resultBox.innerHTML = `<div class="op-name">${esc(name)} <span class="cx">${esc(complexity)}</span></div><div class="pending">Running… use Play / Step.</div>`;
      this.render();
      this.play();
    }
    step() {
      if (this.index >= this.steps.length - 1) { this.pause(); return false; }
      this.index++;
      const s = this.steps[this.index];
      if (s.commit && !s.done) { s.run(); s.done = true; }
      this.state = s.state;
      this.msg.innerHTML = s.msg;
      const li = document.createElement('li'); li.innerHTML = s.msg; this.log.appendChild(li);
      this.log.scrollTop = this.log.scrollHeight;
      if (this.index === this.steps.length - 1) {
        this.resultBox.querySelector('.pending') && (this.resultBox.querySelector('.pending').outerHTML = `<div class="final">${this.pendingResult}</div>`);
        this.pause();
      }
      this.render();
      return true;
    }
    play() {
      if (!this.steps.length) return;
      if (this.index >= this.steps.length - 1) this.replay();
      this.pause();
      this.root.classList.add('is-playing');
      this.timer = setInterval(() => { if (!this.step()) this.pause(); }, this.speed);
    }
    pause() { clearInterval(this.timer); this.timer = null; this.root.classList.remove('is-playing'); }
    replay() {
      // replays highlights; a committed deletion is not undone
      this.pause(); this.index = -1; this.state = emptyState(); this.log.innerHTML = '';
      this.msg.textContent = 'Reset to the first step.'; this.render();
    }
    setSpeed(ms) { this.speed = ms; if (this.timer) { this.pause(); this.play(); } }

    _bind() {
      const q = sel => this.root.querySelector(sel);
      const input = q('#viz-input');
      const run = op => () => this[op](input.value);
      q('#viz-insert').addEventListener('click', run('opInsert'));
      q('#viz-search').addEventListener('click', run('opSearch'));
      q('#viz-prefix').addEventListener('click', run('opPrefix'));
      q('#viz-delete').addEventListener('click', run('opDelete'));
      q('#viz-traverse').addEventListener('click', () => this.opTraverse());
      input.addEventListener('keydown', e => { if (e.key === 'Enter') this.opPrefix(input.value); });
      q('#viz-play').addEventListener('click', () => (this.timer ? this.pause() : this.play()));
      q('#viz-step-btn').addEventListener('click', () => { this.pause(); this.step(); });
      q('#viz-reset').addEventListener('click', () => this.replay());
      const speed = q('#viz-speed');
      speed.addEventListener('input', () => this.setSpeed(2100 - Number(speed.value)));
      this.setSpeed(2100 - Number(speed.value));
      q('#viz-load-demo').addEventListener('click', () => this.loadWords(DEMO_WORDS, 'S'));
    }
  }

  /* ---------- Guided demonstration scenario (Section F) ---------- */
  function initScenario(viz) {
    const box = document.getElementById('scenario');
    if (!box) return;
    const out = box.querySelector('#scenario-output');
    const steps = [
      { label: 'Load the 12 demo reports', run: () => { viz.loadWords(DEMO_WORDS, 'S'); return 'Loaded 12 reports (two are “pen”: S-01 and S-02). Distinct words: ' + viz.trie.wordCount + ', nodes: ' + viz.trie.nodeCount + '.'; } },
      { label: 'Search “pen”', run: () => { viz.opPrefix('pen'); const r = viz.trie.autocomplete('pen').results; return 'Prefix “pen” → ' + r.map(m => m.word + ' [' + m.ids.join(', ') + ']').join('; '); } },
      { label: 'Return pen report S-01', run: () => { const r = viz.trie.remove('pen', 'S-01'); viz._resetPlayback('S-01 marked returned and removed from the Trie.'); viz.opSearch('pen'); return `Removed S-01 → pruned ${r.pruned.length} nodes. Exact search “pen” still finds: ${viz.trie.search('pen').ids.join(', ') || 'nothing'}.`; } },
      { label: 'Return pen report S-02', run: () => { const r = viz.trie.remove('pen', 'S-02'); viz._resetPlayback('S-02 removed.'); viz.opPrefix('pen'); return `Removed S-02 → pruned ${r.pruned.length} nodes (the p-e-n path is still used). “pen” is no longer a word, but prefix “pen” still returns: ${viz.trie.autocomplete('pen').results.map(m => m.word).join(', ')}.`; } },
      { label: 'Delete “pendant”', run: () => { const before = viz.trie.nodeCount; viz.opDelete('pendant'); return `The letters in “dant” belong only to pendant. Deleting it removes four nodes. Nodes before: ${before}.`; } },
      { label: 'Search “pen” again', run: () => { viz.opPrefix('pen'); const names = viz.trie.autocomplete('pen').results.map(m => m.word);
        return 'Names still starting with “pen”: ' + (names.join(', ') || 'none') + '.'; } }
    ];
    const list = box.querySelector('#scenario-steps');
    steps.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'scenario-step'; b.type = 'button'; b.disabled = i !== 0;
      b.innerHTML = `<span class="n">${i + 1}</span>${esc(s.label)}`;
      b.addEventListener('click', () => {
        viz._flush();
        if (i === 0) out.replaceChildren();
        list.querySelectorAll('.scenario-step').forEach((x, j) => {
          x.classList.toggle('done', j <= i);
          x.disabled = j !== 0 && j !== i + 1;
        });
        const li = document.createElement('li'); li.textContent = s.run(); out.appendChild(li);
        // Keep the controls and the running explanation together during a talk.
        const next = list.children[i + 1] || list.children[0];
        next.focus({ preventScroll: true });
      });
      list.appendChild(b);
    });
  }

  window.CT.initVisualizer = function () {
    const root = document.getElementById('viz-app');
    if (!root) return null;
    const viz = new TrieVisualizer(root);
    initScenario(viz);
    return viz;
  };
  window.CT.DEMO_WORDS = DEMO_WORDS;
})();
