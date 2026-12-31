/**
 * End-to-end browser checks for CampusTrace using headless Chrome (DevTools Protocol).
 * No npm packages needed (Node 22+ has a global WebSocket).
 *
 * Usage:  node tests/browser.check.js [screenshotDir]
 * Env:    CHROME=path/to/chrome.exe   (defaults to the usual Windows install paths)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2] || path.join(os.tmpdir(), 'campustrace-shots');
const PORT = 8768, DBG = 9336;
const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => fs.existsSync(p));

const TYPES = { '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.md': 'text/markdown', '.pdf': 'application/pdf', '.zip': 'application/zip', '.cpp': 'text/plain' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const record = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

(async () => {
  if (!CHROME) { console.error('Chrome/Edge not found. Set CHROME=...'); process.exit(2); }
  fs.mkdirSync(SHOTS, { recursive: true });
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });

  let targets;
  for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${DBG}/json/list`)).json(); if (targets.length) break; } catch (e) { } await sleep(200); }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const listeners = [];
  const errors = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') errors.push('exception: ' + msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception || {}).description);
    if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) errors.push('console.' + msg.params.type + ': ' + msg.params.args.map(a => a.value || a.description).join(' '));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error' && !/fonts\.(googleapis|gstatic)/.test(msg.params.entry.url || '')) errors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    listeners.forEach(l => l(msg));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const waitEvent = name => new Promise(r => { const l = m => { if (m.method === name) { listeners.splice(listeners.indexOf(l), 1); r(m); } }; listeners.push(l); });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text);
    return r.result.result.value;
  };
  const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.result.data, 'base64')); };
  const goto = async url => { const l = waitEvent('Page.loadEventFired'); await send('Page.navigate', { url }); await l; await sleep(400); };

  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  console.log('\nCampusTrace browser checks (' + path.basename(CHROME) + ')\n');

  const base = `http://127.0.0.1:${PORT}/`;
  await goto(base);
  await evaluate(`localStorage.clear(); return 1;`);
  await goto(base);
  await evaluate(`window.confirm = () => true; return 1;`);
  const search = q => `const i=document.getElementById('search-input'); i.value=${JSON.stringify(q)}; i.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,50));`;

  try {
    let r = await evaluate(`return { title: document.title, n: CT.app.getRecords().length, nodes: +document.getElementById('stat-nodes').textContent, trieNodes: CT.app.trie.nodeCount };`);
    record('Page loads with 12 demo reports', r.n === 12, `title="${r.title}", reports=${r.n}`);
    record('Trie rebuilt on load, node counter matches', r.nodes === r.trieNodes && r.nodes > 1, `${r.nodes} nodes`);

    r = await evaluate(`return [...document.querySelectorAll('#example-modes button')].map(button => {
      button.click();
      return [parseInt(document.querySelector('#example-count').textContent),
        document.querySelectorAll('.hero-tree .e.lit').length,
        document.querySelectorAll('.hero-tree .n.lit').length,
        document.querySelector('.phone-edge').classList.contains('lit')];
    });`);
    record('Lesson shows correct report counts and paths', JSON.stringify(r) === '[[0,2,2,false],[2,3,3,false],[4,10,10,false]]', JSON.stringify(r));
    r = await evaluate(`const panels = [...document.querySelectorAll('#practice details, .code-study')];
      return panels.length === 12 && panels.every(panel => {
        const summary = panel.querySelector('summary');
        summary.click(); const opened = panel.open; summary.click();
        return opened && !panel.open;
      });`);
    record('Six viva answers and six code panels expand and close', r);
    const quickMatches = await evaluate(`document.querySelector('#quick-search input').value=' PEN '; document.querySelector('#quick-search button').click(); return document.querySelectorAll('#report-list .report').length;`);
    r = await evaluate(`${search('pen')} return { cards: document.querySelectorAll('#report-list .report').length, sugg: [...document.querySelectorAll('#suggestions li[data-word]')].map(l=>l.dataset.word), info: document.getElementById('search-info').textContent };`);
    record('Search "pen" shows 4 reports (2 pens, pencil, pendant)', quickMatches === 4 && r.cards === 4, r.info);
    record('Autocomplete suggestions for "pen"', JSON.stringify(r.sugg) === '["pen","pencil","pendant"]', r.sugg.join(', '));

    r = await evaluate(`${search('  PEN ')} return document.querySelectorAll('#report-list .report').length;`);
    record('Case/space-insensitive search "  PEN "', r === 4, r + ' cards');
    r = await evaluate(`${search('laptop')} return document.querySelector('#report-list .empty-state') !== null;`);
    record('Nonexistent item shows empty state', r === true);
    r = await evaluate(`${search('')} return document.querySelectorAll('#report-list .report').length;`);
    record('Empty search lists all active reports', r === 12, r + ' cards');

    r = await evaluate(`document.querySelector('[data-filter-type="found"]').click(); const n=document.querySelectorAll('#report-list .report.found').length, all=document.querySelectorAll('#report-list .report').length; document.querySelector('[data-filter-type="all"]').click(); return {n, all};`);
    record('Filter: found only', r.n === r.all && r.all === 6, r.all + ' found reports');

    r = await evaluate(`document.getElementById('f-name').value='Laptop  Charger'; document.getElementById('t-found').checked=true; document.getElementById('f-location').value='Computer Lab 1'; document.getElementById('f-desc').value='Grey 90W'; document.querySelector('#report-form button[type=submit]').click(); await new Promise(r=>setTimeout(r,50)); ${search('lap')} return { n: CT.app.getRecords().length, cards: [...document.querySelectorAll('#report-list .report h4')].map(h=>h.textContent), toast: document.getElementById('toast').textContent };`);
    record('Report found item → inserted & searchable', r.n === 13 && r.cards[0] === 'laptop charger', r.toast);

    await goto(base);
    r = await evaluate(`window.confirm = () => true; ${search('lap')} return { n: CT.app.getRecords().length, cards: document.querySelectorAll('#report-list .report').length };`);
    record('LocalStorage persistence after reload', r.n === 13 && r.cards === 1, `${r.n} reports, "lap" → ${r.cards}`);

    r = await evaluate(`${search('pen')} document.querySelector('.report[data-id="CT-0001"] [data-act="return"]').click(); await new Promise(r=>setTimeout(r,50)); return { ids: [...document.querySelectorAll('#report-list .report')].map(c=>c.dataset.id), exact: CT.app.trie.search('pen').ids };`);
    record('Return one pen → other pen still found', !r.ids.includes('CT-0001') && r.exact.join() === 'CT-0002', 'results ' + r.ids.join(', '));
    r = await evaluate(`document.querySelector('.report[data-id="CT-0002"] [data-act="return"]').click(); await new Promise(r=>setTimeout(r,50)); return { words: CT.app.trie.autocomplete('pen').results.map(m=>m.word), returned: +document.getElementById('stat-returned').textContent };`);
    record('Return both pens → pencil & pendant remain', r.words.join() === 'pencil,pendant' && r.returned === 2, r.words.join(', '));
    r = await evaluate(`document.getElementById('filter-status').value='returned'; document.getElementById('filter-status').dispatchEvent(new Event('change')); ${search('')} const n=document.querySelectorAll('#report-list .report.returned').length; document.getElementById('filter-status').value='active'; document.getElementById('filter-status').dispatchEvent(new Event('change')); return n;`);
    record('Returned filter shows returned history', r === 2, r + ' returned');
    r = await evaluate(`const before=CT.app.trie.nodeCount; ${search('pendant')} document.querySelector('.report[data-id="CT-0004"] [data-act="delete"]').click(); await new Promise(r=>setTimeout(r,50)); return { before, after: CT.app.trie.nodeCount, exists: CT.app.getRecords().some(x=>x.id==='CT-0004') };`);
    record('Delete pendant report → record removed, 4 nodes pruned', !r.exists && r.before - r.after === 4, `${r.before} → ${r.after} nodes`);
    r = await evaluate(`document.getElementById('reset-demo').click(); await new Promise(r=>setTimeout(r,50)); return CT.app.getRecords().length;`);
    record('Reset demo data', r === 12, r + ' reports');

    // Visualizer
    r = await evaluate(`const v=CT.viz; v.loadWords(CT.DEMO_WORDS,'S'); v.opPrefix('pen'); v.pause(); let s=0; while(v.step()) s++; return { steps: v.steps.length, visited: +document.getElementById('viz-visited').textContent, svgNodes: document.querySelectorAll('#viz-svg .node').length, trieNodes: v.trie.nodeCount, matched: document.querySelectorAll('#viz-svg .node.is-matched').length, result: document.getElementById('viz-result').textContent };`);
    record('Visualizer draws every real Trie node', r.svgNodes === r.trieNodes, `${r.svgNodes} SVG nodes`);
    record('Visualizer prefix "pen" animation completes with 3 matches', r.matched === 3 && /4 report/.test(r.result), `${r.steps} steps, ${r.visited} visited`);
    r = await evaluate(`const v=CT.viz; v.opSearch('pe'); v.pause(); while(v.step()); const a=document.getElementById('viz-result').textContent; v.opInsert('pens'); v.pause(); while(v.step()); const b=document.querySelectorAll('#viz-svg .node.is-created').length; v.opTraverse(); v.pause(); while(v.step()); return {a, b, c: document.getElementById('viz-result').textContent};`);
    record('Visualizer exact search "pe" = not found (prefix only)', /Not found/.test(r.a));
    record('Visualizer insert "pens" creates exactly 1 node', r.b === 1, r.b + ' created');
    record('Visualizer traversal lists all words', /12 stored words/.test(r.c), r.c.slice(0, 60) + '…');
    r = await evaluate(`const v=CT.viz; v.play(); await new Promise(r=>setTimeout(r,200)); const playing=document.getElementById('viz-app').classList.contains('is-playing'); v.pause(); const paused=!document.getElementById('viz-app').classList.contains('is-playing'); v.replay(); return {playing, paused, step: document.getElementById('viz-step').textContent};`);
    record('Play / pause / reset controls', r.playing && r.paused && /^0 \//.test(r.step), 'step ' + r.step);

    r = await evaluate(`const v=CT.viz; v.loadWords(CT.DEMO_WORDS,'S'); const n0=v.trie.nodeCount; v.opDelete('pendant'); v.pause(); v.opDelete('pendant'); v.pause(); while(v.step()); return { pruned: n0 - v.trie.nodeCount, msg: document.getElementById('viz-result').textContent };`);
    record('Visualizer: interrupted delete is committed before next op', r.pruned === 4 && /Nothing deleted/.test(r.msg), `${r.pruned} nodes pruned; 2nd delete: ${r.msg.slice(0, 50)}`);
    r = await evaluate(`await new Promise(r=>setTimeout(r,3000)); const t=document.getElementById('toast'); const b=t.getBoundingClientRect(); return { vis: getComputedStyle(t).visibility, top: Math.round(b.top), vh: innerHeight };`);
    record('Hidden toast does not overlap the page', r.vis === 'hidden', `visibility ${r.vis}`);

    // Scenario
    r = await evaluate(`const btns=[...document.querySelectorAll('.scenario-step')]; const out=[]; for (const b of btns){ b.click(); CT.viz.pause(); out.push(document.querySelector('#scenario-output').lastElementChild.textContent); } return { n: btns.length, out, words: CT.viz.trie.autocomplete('pen').results.map(m=>m.word), pen: CT.viz.trie.search('pen').found };`);
    record('Scenario: 6 steps run', r.n === 6);
    record('Scenario: "pen" → pen×2, pencil, pendant', /pen \[S-01, S-02\]; pencil \[S-03\]; pendant \[S-04\]/.test(r.out[1]), r.out[1]);
    record('Scenario: return S-01 → S-02 still found', /still finds: S-02/.test(r.out[2]), r.out[2]);
    record('Scenario: return S-02 → 0 pruned, pencil & pendant remain', /pruned 0 nodes/.test(r.out[3]) && /pencil, pendant/.test(r.out[3]), r.out[3]);
    record('Scenario: delete pendant → only pencil under "pen"', r.words.join() === 'pencil' && !r.pen, r.words.join());

    // Operations tabs
    r = await evaluate(`const tabs=[...document.querySelectorAll('#operations [role=tab]')]; let ok=true; for (const t of tabs){ t.click(); const vis=[...document.querySelectorAll('#operations [role=tabpanel]')].filter(p=>!p.hidden); ok = ok && vis.length===1 && vis[0].id===t.getAttribute('aria-controls'); } tabs[0].click(); return {ok, n: tabs.length};`);
    record('Operation tabs (6) switch panels', r.ok && r.n === 6);

    // Benchmark
    r = await evaluate(`document.querySelectorAll('input[name=bench-size]').forEach(c=>c.checked = c.value==='100'||c.value==='1000'||c.value==='10000'); document.getElementById('bench-trials').value='11'; document.getElementById('bench-run').click(); for (let i=0;i<200 && document.getElementById('bench-run').disabled===false;i++) await new Promise(r=>setTimeout(r,10)); for (let i=0;i<600 && document.getElementById('bench-run').disabled;i++) await new Promise(r=>setTimeout(r,50)); return { rows: document.querySelectorAll('#bench-table tbody tr').length, same: [...document.querySelectorAll('#bench-table td.ok')].length, bars: document.querySelectorAll('#bench-chart .bar').length };`);
    record('Benchmark runs, results identical, chart drawn', r.rows === 3 && r.same === 3 && r.bars === 6, `${r.rows} rows, ${r.bars} bars`);

    // Architecture
    r = await evaluate(`const s=[...document.querySelectorAll('.arch-step')]; s[2].click(); return { n: s.length, t: document.querySelector('#arch-detail h3').textContent };`);
    record('Architecture diagram interactive (7 components)', r.n === 7 && r.t === 'Trie Data Structure');

    // Presentation iframe
    r = await evaluate(`const d=document.getElementById('deck-frame').contentDocument; const n=d.querySelectorAll('.slide').length; d.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'})); const idx=[...d.querySelectorAll('.slide')].findIndex(s=>s.classList.contains('active')); d.dispatchEvent(new KeyboardEvent('keydown',{key:'n'})); const notes=d.getElementById('notes').classList.contains('show') && d.getElementById('notes-text').textContent.length>50; return {n, idx, notes};`);
    record('Presentation: 12 slides, arrow keys, speaker notes', r.n === 12 && r.idx === 1 && r.notes, `slide index after → = ${r.idx}`);

    // Team (exact names + registration numbers, equal-size cards, footer, slides)
    const TEAM = [['Muhammad Ayan', 'F25607218'], ['Waqar Ahmed', 'F25607259'], ['Muhammad Dawood', 'F25607260'], ['Haris Nawaz', 'F25607227']];
    r = await evaluate(`const cards=[...document.querySelectorAll('#team .member-card')]; const w=cards.map(c=>Math.round(c.getBoundingClientRect().width)), h=cards.map(c=>Math.round(c.getBoundingClientRect().height)); return { cards: cards.map(c=>[c.querySelector('h3').textContent.trim(), c.querySelector('.reg').textContent.replace('Reg. No.','').trim()]), w, h, foot: document.querySelector('footer').textContent, placeholders: /\\[(Registration|Group member|Instructor|University)/.test(document.body.innerHTML) };`);
    record('Team section: 4 exact members & reg. numbers', JSON.stringify(r.cards) === JSON.stringify(TEAM), r.cards.map(c => c.join(' ')).join('; '));
    record('Team cards equally sized', new Set(r.w).size === 1 && new Set(r.h).size === 1, `widths ${r.w.join('/')}, heights ${r.h.join('/')}`);
    record('Footer lists all four members', TEAM.every(([n, g]) => r.foot.includes(n) && r.foot.includes(g)));
    record('No team/course placeholders left', !r.placeholders);
    r = await evaluate(`const d=document.getElementById('deck-frame').contentDocument; const s=[...d.querySelectorAll('.slide')]; return [s[0].textContent, s[11].textContent];`);
    record('Intro & closing slides list all four members', r.every(t => TEAM.every(([n, g]) => t.includes(n) && t.includes(g))));

    // Academic details (as on the reference site)
    const ACAD = ['National University of Technology', 'Department of Artificial Intelligence', 'CS210', 'Ms. Attia Shabbir'];
    r = await evaluate(`const d=document.getElementById('deck-frame').contentDocument; return { hero: document.querySelector('.hero').textContent, team: document.querySelector('#team').textContent, foot: document.querySelector('footer').textContent, s1: d.querySelectorAll('.slide')[0].textContent, cls: document.body.textContent.includes('BS-AI 2025 (B)') };`);
    record('University, department, course & instructor shown (hero, team, footer, slide 1)', ['hero', 'team', 'foot', 's1'].every(k => ACAD.every(a => r[k].includes(a))) && r.cls);

    // Links
    r = await evaluate(`const urls=new Set(); document.querySelectorAll('a[href],link[href],script[src],iframe[src]').forEach(e=>{ const u=e.href||e.src; if(u && u.startsWith(location.origin)) urls.add(u.split('#')[0]); }); const bad=[]; for (const u of urls){ const res=await fetch(u); if(!res.ok) bad.push(res.status+' '+u.replace(location.origin,'')); } const anchors=[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href')).filter(h=>h.length>1 && !document.querySelector(h)); return {n: urls.size, bad, anchors};`);
    record('All local links/downloads return 200', r.bad.length === 0, `${r.n} URLs checked${r.bad.length ? '; broken: ' + r.bad.join(', ') : ''}`);
    record('All in-page anchors resolve', r.anchors.length === 0, r.anchors.join(', '));

    // Screenshots + responsive
    await evaluate(`const st=document.createElement('style'); st.textContent='html{scroll-behavior:auto!important}'; document.head.appendChild(st); Element.prototype.scrollIntoView = function(){ window.scrollTo(0, this.getBoundingClientRect().top + window.scrollY - 70); }; window.scrollTo(0,0); document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in')); return 1;`);
    await sleep(3200);
    await shot('desktop-hero.png');
    await evaluate(`document.getElementById('visualizer').scrollIntoView(); CT.viz.loadWords(CT.DEMO_WORDS,'S'); CT.viz.opPrefix('pen'); CT.viz.pause(); for(let i=0;i<6;i++) CT.viz.step(); await new Promise(r=>setTimeout(r,600)); document.getElementById('visualizer').scrollIntoView(); return 1;`);
    await shot('desktop-visualizer.png');
    await evaluate(`document.getElementById('dashboard').scrollIntoView(); ${search('wa')} return 1;`);
    await shot('desktop-dashboard.png');
    await evaluate(`document.getElementById('team').scrollIntoView(); return 1;`); await sleep(300); await shot('desktop-team.png');
    await evaluate(`document.getElementById('downloads').scrollIntoView(); return 1;`); await sleep(300); await shot('desktop-downloads.png');
    r = await evaluate(`const a=[...document.querySelectorAll('.nav-links a')]; return a.filter(x=>x.getBoundingClientRect().height>40).map(x=>x.textContent);`);
    record('Desktop nav labels stay on one line', r.length === 0, r.join(', '));
    await evaluate(`document.getElementById('theme-toggle').click(); document.getElementById('benchmark').scrollIntoView(); return 1;`);
    await sleep(300); await shot('desktop-dark-benchmark.png');
    r = await evaluate(`return document.documentElement.dataset.theme;`);
    record('Dark mode toggle', r === 'dark');
    await evaluate(`document.getElementById('theme-toggle').click(); return 1;`);

    for (const w of [390, 768]) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 500 });
      await sleep(300);
      r = await evaluate(`window.scrollTo(0,0); const cw=document.documentElement.clientWidth; const off=[...document.querySelectorAll('body *')].filter(e=>{const b=e.getBoundingClientRect(); return b.width>0 && b.right>cw+1 && !e.closest('.table-wrap,.viz-canvas,pre,#report-list,svg,.deck-wrap');}).filter((e,_,a)=>!a.some(o=>o!==e&&e.contains(o))).slice(0,6).map(e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ').join('.'):'')+'@'+Math.round(e.getBoundingClientRect().right)); return { sw: document.documentElement.scrollWidth, cw, off };`);
      record(`No horizontal overflow at ${w}px`, r.sw <= r.cw + 1, `scrollWidth ${r.sw} / viewport ${r.cw}${r.off.length ? '; overflowing: ' + r.off.join(', ') : ''}`);
      await shot(`mobile-${w}-hero.png`);
    }
    await evaluate(`document.getElementById('nav-toggle').click(); return 1;`); await sleep(200);
    r = await evaluate(`return getComputedStyle(document.querySelector('.nav-links')).display;`);
    const opened = r === 'flex';
    await shot('mobile-768-menu.png');
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})); return document.getElementById('nav-toggle').getAttribute('aria-expanded');`).then(state => record('Mobile menu opens and closes on Escape', opened && state === 'false'));
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await sleep(300);
    await evaluate(`document.getElementById('dashboard').scrollIntoView(); return 1;`); await shot('mobile-390-dashboard.png');

    await goto(base + 'docs/presentation.html');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await sleep(500);
    await shot('slide-01.png');
    for (let slide = 2; slide <= 12; slide++) {
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'})); return 1;`);
      await sleep(400);
      await shot('slide-' + String(slide).padStart(2, '0') + '.png');
    }
  } catch (e) {
    record('Unexpected error during checks', false, e.message);
  }
  record('No JavaScript errors / failed requests in console', errors.length === 0, errors.slice(0, 5).join(' | '));

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed. Screenshots: ${SHOTS}\n`);
  ws.close(); chrome.kill(); server.close();
  process.exit(failed ? 1 : 0);
})();
