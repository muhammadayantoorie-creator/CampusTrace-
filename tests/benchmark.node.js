/**
 * Command-line benchmark (same code the website runs).
 * Usage: node tests/benchmark.node.js
 * Prints median times over 21 trials for three prefixes on 100..50,000 seeded records.
 */
'use strict';
const path = require('path');
globalThis.window = globalThis;
window.CT = require(path.join(__dirname, '..', 'js', 'trie.js'));
require(path.join(__dirname, '..', 'js', 'benchmark.js'));
(async () => {
  console.log(`Node ${process.version}`);
  for (const q of ['blue wa', 'b', 'red water bottle']) {
    const rows = await CT.bench.runAll([100, 1000, 10000, 50000], q, 21);
    console.log(`\nPrefix "${q}"`);
    console.table(rows.map(r => ({
      records: r.n, 'trie build ms': +r.build.toFixed(2), 'trie median ms': +r.trieMs.toFixed(4),
      'linear median ms': +r.linMs.toFixed(4), 'linear/trie': +(r.linMs / r.trieMs).toFixed(2),
      'trie nodes visited': r.trieVisited, 'linear chars compared': r.linChars,
      results: r.results, 'trie nodes': r.trieNodes, 'same results': r.equal
    })));
  }
})();
