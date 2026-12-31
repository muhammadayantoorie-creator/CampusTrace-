/**
 * CampusTrace — Trie (Prefix Tree) implementation
 * ------------------------------------------------
 * A real, pointer-based Trie. Every search walks the tree one character at a
 * time; nothing here scans the whole dataset, calls Array.filter() over the
 * records, or uses String.startsWith().
 *
 * Design decisions
 *  - children: a Map<char, TrieNode> (sparse: only characters that occur get memory)
 *  - ids:      a Set of report IDs stored at the terminal node. Two reports
 *              called "pen" share ONE path and ONE terminal node holding two IDs.
 *  - A node is "terminal" (end of word) when ids.size > 0.
 *  - remove(word, id) deletes one report ID; nodes are pruned bottom-up only
 *    when they hold no IDs and have no children (no other word needs them).
 */
(function (global) {
  'use strict';

  /** Normalise user input: lowercase, trim, collapse inner whitespace. */
  function normalize(text) {
    return String(text == null ? '' : text).toLowerCase().trim().replace(/\s+/g, ' ');
  }

  let NEXT_UID = 1;

  class TrieNode {
    constructor(char, parent) {
      this.uid = NEXT_UID++;          // stable identity for the SVG visualizer
      this.char = char;               // character on the edge from parent ('' for root)
      this.parent = parent || null;
      this.children = new Map();      // char -> TrieNode
      this.ids = new Set();           // report IDs that end exactly here
    }
    get isTerminal() { return this.ids.size > 0; }
  }

  class Trie {
    constructor() {
      this.root = new TrieNode('', null);
      this.nodeCount = 1;             // includes the root
      this.wordCount = 0;             // distinct words (terminal nodes)
      this.refCount = 0;              // total report IDs stored
    }

    /** Insert one report. O(L) where L = word length. */
    insert(word, id) {
      const w = normalize(word);
      if (!w) return { ok: false, reason: 'empty', created: [] };
      let node = this.root;
      const created = [];
      for (const ch of w) {
        let next = node.children.get(ch);
        if (!next) {
          next = new TrieNode(ch, node);
          node.children.set(ch, next);
          this.nodeCount++;
          created.push(next.uid);
        }
        node = next;
      }
      if (node.ids.has(id)) return { ok: false, reason: 'duplicate-id', created };
      if (node.ids.size === 0) this.wordCount++;
      node.ids.add(id);
      this.refCount++;
      return { ok: true, word: w, created, terminalUid: node.uid };
    }

    /** Walk the path for `text`. Returns the last node reached and the path. O(len). */
    _walk(text) {
      let node = this.root;
      const path = [node];
      for (const ch of text) {
        const next = node.children.get(ch);
        if (!next) return { node: null, path, failedAt: ch };
        node = next;
        path.push(node);
      }
      return { node, path, failedAt: null };
    }

    /** Exact search: report IDs stored for this exact word. O(L). */
    search(word) {
      const w = normalize(word);
      if (!w) return { found: false, ids: [], visited: 0, path: [] };
      const { node, path } = this._walk(w);
      const found = !!node && node.isTerminal;
      return { found, ids: found ? [...node.ids] : [], visited: path.length, path: path.map(n => n.uid) };
    }

    /** Does any stored word begin with this prefix? O(P). */
    startsWith(prefix) {
      const p = normalize(prefix);
      if (!p) return this.refCount > 0;
      const { node } = this._walk(p);
      return !!node;
    }

    /**
     * Autocomplete: walk to the prefix node (O(P)), then depth-first traverse
     * its subtree (O(V) nodes) collecting every report reference (O(R)).
     * Results come out in alphabetical order because children are visited sorted.
     */
    autocomplete(prefix, limit) {
      const p = normalize(prefix);
      const max = limit == null ? Infinity : limit;
      if (!p) return { results: [], visited: 0, prefixFound: false, path: [] };
      const { node, path } = this._walk(p);
      if (!node) return { results: [], visited: path.length, prefixFound: false, path: path.map(n => n.uid) };
      const results = [];
      let visited = path.length;
      const stack = [[node, p]];
      while (stack.length && results.length < max) {
        const [cur, word] = stack.pop();
        if (cur !== node) visited++;
        if (cur.isTerminal) results.push({ word, ids: [...cur.ids], uid: cur.uid });
        // push in reverse sorted order so the smallest character is popped first
        const keys = [...cur.children.keys()].sort().reverse();
        for (const k of keys) stack.push([cur.children.get(k), word + k]);
      }
      return { results, visited, prefixFound: true, path: path.map(n => n.uid) };
    }

    /** Flat list of report IDs for a prefix (helper for the dashboard / benchmark). */
    prefixIds(prefix) {
      const r = this.autocomplete(prefix);
      const ids = [];
      for (const m of r.results) for (const id of m.ids) ids.push(id);
      return { ids, visited: r.visited };
    }

    /**
     * Remove ONE report ID from a word. O(L).
     * After removing the ID, walk back up and delete nodes that are now useless:
     * no IDs and no children. Stops at the first node still needed by another word.
     */
    remove(word, id) {
      const w = normalize(word);
      if (!w) return { removed: false, reason: 'empty', pruned: [] };
      const { node } = this._walk(w);
      if (!node || !node.ids.has(id)) return { removed: false, reason: 'not-found', pruned: [] };
      node.ids.delete(id);
      this.refCount--;
      if (node.ids.size === 0) this.wordCount--;
      const pruned = [];
      let cur = node;
      while (cur !== this.root && cur.ids.size === 0 && cur.children.size === 0) {
        const parent = cur.parent;
        parent.children.delete(cur.char);
        cur.parent = null;
        this.nodeCount--;
        pruned.push(cur.uid);
        cur = parent;
      }
      return { removed: true, pruned, stillTerminal: node.ids.size > 0 };
    }

    /** Pre-order traversal of every stored word (alphabetical). */
    traverse() {
      const out = [];
      const dfs = (n, word) => {
        if (n.isTerminal) out.push({ word, ids: [...n.ids] });
        for (const k of [...n.children.keys()].sort()) dfs(n.children.get(k), word + k);
      };
      dfs(this.root, '');
      return out;
    }

    /** Path of node uids for a word or prefix (used by the visualizer). */
    trace(text) {
      const { node, path, failedAt } = this._walk(normalize(text));
      return { reached: !!node, node, path, failedAt };
    }

    clear() {
      this.root = new TrieNode('', null);
      this.nodeCount = 1; this.wordCount = 0; this.refCount = 0;
    }

    /** Rough memory model: each node = object + Map + Set. Purely an estimate. */
    stats() {
      return { nodes: this.nodeCount, words: this.wordCount, refs: this.refCount };
    }
  }

  const api = { Trie, TrieNode, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.CT = Object.assign(global.CT || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
