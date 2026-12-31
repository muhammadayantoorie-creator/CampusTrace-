/**
 * CampusTrace Trie tests — run with:  node tests/trie.test.js
 * Zero dependencies. Uses Node's built-in assert module.
 */
'use strict';
const assert = require('assert');
const path = require('path');
const { Trie, normalize } = require(path.join(__dirname, '..', 'js', 'trie.js'));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS  ' + name); }
  catch (e) { failed++; console.log('  FAIL  ' + name + '\n        ' + e.message); }
}
const words = r => r.results.map(x => x.word);
const allIds = r => r.results.flatMap(x => x.ids).sort();

function demoTrie() {
  const t = new Trie();
  const items = ['pen', 'pen', 'pencil', 'pendant', 'phone', 'charger', 'wallet',
                 'watch', 'water bottle', 'keys', 'headphones', 'id card'];
  items.forEach((w, i) => t.insert(w, 'CT-' + String(i + 1).padStart(3, '0')));
  return t;
}

console.log('\nCampusTrace Trie test suite\n');

test('empty trie: search, prefix and autocomplete return nothing', () => {
  const t = new Trie();
  assert.strictEqual(t.search('pen').found, false);
  assert.strictEqual(t.startsWith('p'), false);
  assert.strictEqual(t.autocomplete('p').results.length, 0);
  assert.strictEqual(t.nodeCount, 1);
});

test('empty / whitespace-only input is rejected safely', () => {
  const t = demoTrie();
  assert.strictEqual(t.insert('   ', 'X').ok, false);
  assert.strictEqual(t.search('').found, false);
  assert.strictEqual(t.autocomplete('   ').results.length, 0);
  assert.strictEqual(t.remove('', 'CT-001').removed, false);
});

test('exact search finds a stored word and not a bare prefix', () => {
  const t = demoTrie();
  assert.strictEqual(t.search('wallet').found, true);
  assert.deepStrictEqual(t.search('wallet').ids, ['CT-007']);
  assert.strictEqual(t.search('wal').found, false, '"wal" is only a prefix');
});

test('prefix search "pen" returns both pen reports, pencil and pendant', () => {
  const t = demoTrie();
  const r = t.autocomplete('pen');
  assert.deepStrictEqual(words(r), ['pen', 'pencil', 'pendant']);
  assert.deepStrictEqual(allIds(r), ['CT-001', 'CT-002', 'CT-003', 'CT-004']);
});

test('prefix "wa" returns wallet, watch, water bottle in order', () => {
  assert.deepStrictEqual(words(demoTrie().autocomplete('wa')), ['wallet', 'watch', 'water bottle']);
});

test('duplicate names share one terminal node with two IDs', () => {
  const t = demoTrie();
  const r = t.search('pen');
  assert.deepStrictEqual(r.ids.sort(), ['CT-001', 'CT-002']);
  assert.strictEqual(t.wordCount, 11, '12 reports but 11 distinct words');
  assert.strictEqual(t.refCount, 12);
});

test('case-insensitive input', () => {
  const t = demoTrie();
  assert.strictEqual(t.search('WaLLeT').found, true);
  assert.deepStrictEqual(words(t.autocomplete('PEN')), ['pen', 'pencil', 'pendant']);
});

test('spaces inside names are preserved and extra spaces normalised', () => {
  const t = demoTrie();
  assert.strictEqual(normalize('  Water    Bottle '), 'water bottle');
  assert.strictEqual(t.search('water   bottle').found, true);
  assert.deepStrictEqual(words(t.autocomplete('id ')), ['id card']);
});

test('nonexistent word / prefix', () => {
  const t = demoTrie();
  assert.strictEqual(t.search('laptop').found, false);
  assert.strictEqual(t.startsWith('lap'), false);
  assert.strictEqual(t.autocomplete('zz').prefixFound, false);
});

test('deleting one duplicate keeps the other pen report searchable', () => {
  const t = demoTrie();
  const before = t.nodeCount;
  const res = t.remove('pen', 'CT-001');
  assert.strictEqual(res.removed, true);
  assert.strictEqual(res.pruned.length, 0);
  assert.deepStrictEqual(t.search('pen').ids, ['CT-002']);
  assert.strictEqual(t.nodeCount, before);
});

test('deleting both pens: pencil and pendant remain, no nodes pruned', () => {
  const t = demoTrie();
  t.remove('pen', 'CT-001');
  const res = t.remove('pen', 'CT-002');
  assert.strictEqual(res.pruned.length, 0, '"pen" path is still needed by pencil/pendant');
  assert.strictEqual(t.search('pen').found, false);
  assert.deepStrictEqual(words(t.autocomplete('pen')), ['pencil', 'pendant']);
});

test('deleting pendant prunes only its own branch "dant"', () => {
  const t = demoTrie();
  const before = t.nodeCount;
  const res = t.remove('pendant', 'CT-004');
  assert.strictEqual(res.pruned.length, 4, 'nodes d,a,n,t removed');
  assert.strictEqual(t.nodeCount, before - 4);
  assert.deepStrictEqual(words(t.autocomplete('pen')), ['pen', 'pencil']);
});

test('deleting a word that is a prefix of another word (pen vs pencil)', () => {
  const t = new Trie();
  t.insert('pen', 'A'); t.insert('pencil', 'B');
  const res = t.remove('pen', 'A');
  assert.strictEqual(res.pruned.length, 0);
  assert.strictEqual(t.search('pencil').found, true);
  assert.strictEqual(t.search('pen').found, false);
});

test('deleting nonexistent reports changes nothing', () => {
  const t = demoTrie();
  const snap = JSON.stringify(t.traverse());
  assert.strictEqual(t.remove('laptop', 'CT-999').removed, false);
  assert.strictEqual(t.remove('pen', 'CT-999').removed, false, 'right word, wrong id');
  assert.strictEqual(t.remove('pe', 'CT-001').removed, false, 'prefix only');
  assert.strictEqual(JSON.stringify(t.traverse()), snap);
});

test('removing every word prunes the trie back to the root', () => {
  const t = demoTrie();
  t.traverse().forEach(e => e.ids.forEach(id => t.remove(e.word, id)));
  assert.strictEqual(t.nodeCount, 1);
  assert.strictEqual(t.root.children.size, 0);
  assert.strictEqual(t.refCount, 0);
});

test('re-inserting the same ID is rejected (no double counting)', () => {
  const t = new Trie();
  t.insert('keys', 'K1');
  assert.strictEqual(t.insert('keys', 'K1').ok, false);
  assert.strictEqual(t.refCount, 1);
});

test('shared prefixes share nodes (node count)', () => {
  const t = new Trie();
  t.insert('pen', 1); t.insert('pencil', 2);
  assert.strictEqual(t.nodeCount, 1 + 6, 'root + p,e,n,c,i,l');
});

test('traversal lists all words alphabetically', () => {
  assert.deepStrictEqual(demoTrie().traverse().map(e => e.word), [
    'charger', 'headphones', 'id card', 'keys', 'pen', 'pencil', 'pendant',
    'phone', 'wallet', 'watch', 'water bottle']);
});

test('autocomplete equals a brute-force reference on 5,000 random names', () => {
  let s = 42; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const alpha = 'abcde ';
  const t = new Trie(); const list = [];
  for (let i = 0; i < 5000; i++) {
    let w = ''; const len = 1 + Math.floor(rnd() * 6);
    for (let j = 0; j < len; j++) w += alpha[Math.floor(rnd() * alpha.length)];
    w = normalize(w); if (!w) continue;
    t.insert(w, i); list.push([w, i]);
  }
  for (const p of ['a', 'ab', 'c d', 'eee', 'b']) {
    const expected = list.filter(([w]) => w.slice(0, p.length) === p).map(x => x[1]).sort((a, b) => a - b);
    const got = t.prefixIds(p).ids.sort((a, b) => a - b);
    assert.deepStrictEqual(got, expected, 'prefix ' + p);
  }
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
