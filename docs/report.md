# CampusTrace — Smart Lost & Found System

### Applying the Trie (Prefix Tree) to Campus Lost-and-Found Search

**Data Structures and Algorithms — Semester Project Report**

| | |
|---|---|
| Project | CampusTrace — Smart Lost & Found System |
| University | National University of Technology (NUTECH) |
| Department | Department of Artificial Intelligence |
| Course | CS210 Data Structures and Algorithms (DSA) |
| Class | BS-AI 2025 (B) |
| Submitted to | Ms. Attia Shabbir |
| Date | December 2026 |
| Selected data structure | Trie (Prefix Tree) |

**Project team**

| Name | Registration Number | Responsibility |
|---|---|---|
| Muhammad Ayan | F25607218 | Trie data structure (JavaScript) and unit tests |
| Waqar Ahmed | F25607259 | C++17 console program and self-tests |
| Muhammad Dawood | F25607260 | Website, dashboard and Trie visualizer |
| Haris Nawaz | F25607227 | Benchmark, complexity analysis, report and presentation |

---

## Abstract

Lost-and-found on a university campus usually depends on chat groups, notice boards and paper registers. These channels are scattered and cannot be searched. As more items are reported, finding a match takes more effort. CampusTrace is a web-based lost-and-found system that stores every report as a structured record and indexes item names in a **Trie (prefix tree)**, a non-linear data structure. A Trie lets the system suggest matching items after each typed character: reaching a prefix of length P takes O(P) steps, independent of the number of stored reports. The project implements insertion, exact search, prefix search, autocomplete, deletion with safe pruning, and traversal, in both JavaScript (for the website) and C++17 (as a console program). Duplicate item names are supported by storing a set of report IDs at each terminal node. The website includes a working dashboard with LocalStorage persistence, an animated SVG visualizer of the real Trie, a guided demonstration scenario, and an in-browser benchmark against a linear array scan. Tests show correct behaviour in all required cases (19 JavaScript tests and 13 C++ tests passed). Measurements show the Trie is about 18 times faster than a linear scan for a selective prefix on 50,000 records, but about 13 times slower for a one-letter prefix that matches a fifth of the data. Memory overhead, lack of typo tolerance and prefix-only matching are discussed, together with improvements such as radix trees and fuzzy search.

---

## 1. Introduction

Data structures decide how quickly a program can answer questions about its data. Choosing one is not only about theory: it should follow from the questions users actually ask. In a lost-and-found system the most common question is “has anyone reported an item like mine?”, and users ask it by typing the beginning of an item name.

This project studies the **Trie**, a tree-based structure for strings, and applies it to campus lost-and-found. The result, **CampusTrace**, is a complete static website that can run locally or on GitHub Pages, plus a standalone C++17 implementation.

## 2. Problem Statement

Students frequently lose wallets, ID cards, headphones, keys, notebooks, pens and chargers. Current practice has these problems:

1. **Scattered channels.** Reports are spread across WhatsApp groups, notice boards and manual registers.
2. **Not searchable.** Chat messages are buried within hours; paper registers cannot be searched at all.
3. **Inconsistent naming.** The same item is written as “ID card”, “id-card” or “Id Card”.
4. **No status tracking.** There is no record of where and when an item was found, or whether it was returned.
5. **Effort grows with volume.** Finding a match means reading every entry, so the work grows linearly with the number of reports.

The problem to solve is: *store lost and found reports so that a student can find matching items quickly while typing, even as the number of reports grows, and so that items can be cleanly removed when they are returned.*

## 3. Objectives

1. Choose a suitable data structure and justify it for a real campus problem.
2. Implement a real Trie with insert, exact search, prefix search, autocomplete, deletion with pruning, and traversal.
3. Support duplicate item names and case- and space-insensitive input.
4. Build a working dashboard: report lost or found items, search with live autocomplete, filter, mark returned, delete, and persist data.
5. Visualise the Trie and animate each operation for teaching.
6. Measure performance honestly against a linear search.
7. Provide an equivalent C++17 implementation, documentation and tests.

## 4. Selected Data Structure: the Trie

A **Trie** (from *retrieval*; Fredkin, 1960) is a rooted tree in which:

- the **root** represents the empty string;
- each **edge** is labelled with one character;
- the path from the root to a node spells a **prefix**;
- a node where a stored word ends is a **terminal node** (end-of-word marker).

Words with a common beginning share the nodes of that beginning. For example, *pen*, *pencil* and *pendant* share p → e → n.

**Why it is non-linear.** In linear structures (arrays, linked lists, stacks, queues) every element has at most one successor. In a Trie a node can have many children, one per distinct next character, so the elements form a hierarchy rather than a sequence.

**Node design in CampusTrace.**

| Field | Purpose |
|---|---|
| `children` | Map from character to child node (only existing edges use memory) |
| `ids` | Set of report IDs whose item name ends here; non-empty means terminal |
| `parent` | Parent pointer (JavaScript), used for bottom-up pruning |
| `uid` | Unique number for drawing the node in the SVG visualizer (JavaScript) |

Storing a **set of IDs** instead of a boolean is the key design decision. Two reports named “pen” share one terminal node holding two IDs, and removing one report leaves the other searchable.

## 5. Justification

| Need of the application | How the Trie meets it |
|---|---|
| Suggest items while the user types | Walk the typed prefix in O(P), then list only that subtree |
| Speed should not degrade as reports grow | Prefix walk cost depends on P, not on the number of reports n |
| Alphabetical suggestions | Visiting children in sorted order yields sorted results |
| Duplicate names | Terminal node stores a set of report IDs |
| Remove returned items | Deletion in O(L) with pruning of unused nodes |
| Common prefixes (pen / pencil / pendant) | Shared prefixes are stored once |

**Alternatives considered.** An *array or linked list* is simple but must compare the prefix with all n names: O(n·P). A *hash table* gives O(L) exact lookup but cannot answer prefix queries without scanning all keys, because hashing does not preserve prefixes. A *balanced BST* or *sorted array* supports prefix ranges in O(P log n + k) but compares whole strings at each step, and a sorted array has O(n) insertion. A *radix tree* has the same advantages as a Trie with fewer nodes, but its insert and delete are harder to implement and explain. The Trie is the clearest fit for prefix search in a teaching project. Section 10 compares these in detail.

## 6. System Architecture

```
User Interface ──► Input Normalization ──► Trie Data Structure ──► Prefix / Exact Search
 (forms, search)    (lowercase, trim,       (TrieNode, Map children,    (autocomplete(),
                     collapse spaces)         Set of report IDs)          search())
                                                                              │
Results Dashboard ◄── Item Records ◄──────────── Matching Item IDs ◄───────────┘
 (cards, filters,      (LocalStorage JSON +        (e.g. CT-0001,
  return / delete)      Map<id, record>)             CT-0002)
```

- **User Interface** (`index.html`, `css/style.css`, `js/app.js`) collects reports and the search query.
- **Input normalization** (`normalize()` in `js/trie.js`) makes “  Water BOTTLE ” and “water bottle” identical.
- **Trie** (`js/trie.js`) indexes item names of *active* reports only. It is rebuilt from LocalStorage on every page load.
- **Search** returns report IDs. A `Map` from ID to record resolves each ID in O(1) average time, so no record list is scanned.
- **Records** are stored as JSON in LocalStorage (`campustrace.records.v1`).
- **Return / delete** actions call `trie.remove(name, id)`, save, and re-render.

The **visualizer** (`js/visualizer.js`) keeps its own Trie instance so that experiments do not change dashboard data, and draws it from the real node objects. The **benchmark** (`js/benchmark.js`) builds fresh Tries from seeded synthetic data.

## 7. Algorithms and Pseudocode

Notation: L = word length, P = prefix length, V = descendant nodes visited, R = report references returned, N = total nodes.

### 7.1 Insertion — O(L)
```
INSERT(word, id):
    node <- root
    for each ch in normalize(word):
        if ch not in node.children: node.children[ch] <- new TrieNode
        node <- node.children[ch]
    node.ids.add(id)
```

### 7.2 Exact search — O(L)
```
SEARCH(word):
    node <- root
    for each ch in normalize(word):
        if ch not in node.children: return NOT FOUND
        node <- node.children[ch]
    return node.ids if node.ids not empty else NOT FOUND
```

### 7.3 Prefix search — O(P)
```
STARTS_WITH(prefix): return WALK(normalize(prefix)) != NULL
```

### 7.4 Autocomplete — O(P + V + R)
```
AUTOCOMPLETE(prefix):
    node <- WALK(prefix);  if node = NULL: return []
    depth-first traverse node's subtree in sorted character order;
    for every terminal node reached, output (prefix + path, ids)
```

### 7.5 Deletion with safe pruning — O(L)
```
REMOVE(word, id):
    node <- WALK(word)
    if node = NULL or id not in node.ids: return FALSE
    node.ids.remove(id)
    while node != root and node.ids empty and node.children empty:
        remove node from node.parent.children
        node <- node.parent
    return TRUE
```
Pruning stops at the first node that is terminal or has another child, so words that share the prefix are never damaged.

### 7.6 Traversal — O(N + R)
```
TRAVERSE(node, word):
    if node.ids not empty: output(word, node.ids)
    for ch in sorted(node.children): TRAVERSE(node.children[ch], word + ch)
```

Full pseudocode is in `docs/algorithms.md`.

## 8. Implementation

### 8.1 Technology
HTML5, CSS3 (custom design system with light and dark themes), vanilla JavaScript, inline SVG, LocalStorage, and C++17. There are no frameworks, no backend and no paid APIs. The web fonts are stored with the project, so the site needs no internet connection and runs fully offline.

### 8.2 JavaScript Trie (`js/trie.js`)
- `TrieNode` with `children: Map`, `ids: Set`, `parent`, `uid`.
- `Trie` with `insert`, `search`, `startsWith`, `autocomplete(prefix, limit)`, `prefixIds`, `remove`, `traverse`, `trace`, `clear`, `stats`.
- Autocomplete uses an explicit stack (iterative DFS), which avoids deep recursion.
- `remove` returns the list of pruned nodes, so the UI can report “pruned 4 nodes”.
- Searching never uses `Array.filter`, `startsWith` or a scan of the record list. It always walks `TrieNode` pointers.

### 8.3 Dashboard (`js/app.js`)
Each report has a unique ID (`CT-0001`, …), name, type (lost or found), category, location, date, description and status (active or returned). On load, active records are inserted into a new Trie. Typing in the search box calls `autocomplete(q, 8)` for suggestions and `prefixIds(q)` for results. Filters apply by type and status. “Mark returned” and “Delete” call `trie.remove`. “Reset demo data” restores the 12 demonstration reports.

### 8.4 Visualizer (`js/visualizer.js`)
The Trie is laid out left to right (depth on the x-axis, leaves spaced on the y-axis, parents centred over their children) and drawn as SVG. Each operation is converted into a list of steps by walking the real nodes. Each step records the current node, the visited nodes and edges, the matches, the new nodes and the nodes to be pruned, plus an explanation. Play, pause, step, reset and a speed slider control playback. Counters show nodes visited, the current step, total nodes and the word and report counts.

### 8.5 C++17 program (`cpp/campustrace.cpp`)
Uses `std::unique_ptr<TrieNode>` children inside a `std::map<char, …>`, so erasing a child frees its whole subtree automatically, with no manual `delete`. Deletion is recursive: each call returns whether the caller should erase the child. A `LostAndFound` class keeps records in a `std::map` and the Trie as an index. The menu supports reporting, exact and prefix search, returning, deleting, listing, printing the Trie and a self-test (`--selftest`).

## 9. Time and Space Complexity

| Operation | Time | Explanation |
|---|---|---|
| Insertion | O(L) | one child lookup or creation per character |
| Exact search | O(L) | one child lookup per character |
| Prefix lookup | O(P) | walk the prefix only |
| Deletion | O(L) | walk down, prune at most L nodes on the way back |
| Autocomplete | O(P + V + R) | walk prefix, visit V subtree nodes, copy R IDs |
| Traversal | O(N + R) | each node once |

Child lookup is O(1) on average with a JavaScript `Map`. It is O(log Σ) with C++ `std::map`, where Σ (the alphabet size) is a small constant.

**Space.** Memory depends on the **number of allocated nodes** and on the **child representation**. In the worst case (no shared prefixes) the node count equals the total number of characters of all distinct names. Shared prefixes reduce this: pen, pencil and pendant need 10 nodes instead of 16. A fixed array of child pointers per node is fast but wastes space on empty slots. A map stores only existing children but has per-entry overhead. Duplicate names add only an ID, not nodes. In the benchmark, 50,000 synthetic names produced 75,681 nodes.

## 10. Comparison with Alternative Data Structures

| Structure | Prefix search | Exact search | Insert | Advantages | Disadvantages |
|---|---|---|---|---|---|
| **Trie** | O(P + V + R) | O(L) | O(L) | independent of n; natural autocomplete; sorted output | high memory overhead; prefix-only |
| Unsorted array | O(n·P) | O(n·L) | O(1) amortised | simple, compact, cache-friendly | every query scans all data |
| Linked list | O(n·P) | O(n·L) | O(1) | cheap insert and delete | linear search; poor locality |
| Hash table | needs full scan | O(L) average | O(L) average | best exact lookup | no prefix or ordering support |
| Balanced BST | O(L log n + k) | O(L log n) | O(L log n) | ordered; range queries | full-string comparisons; depends on n |
| Radix tree | O(P + V + R) | O(L) | O(L) | far fewer nodes than a Trie | complex edge splitting and merging |

## 11. Testing and Actual Results

### 11.1 Unit tests — JavaScript (`node tests/trie.test.js`)
All **19 of 19 tests passed** (Node v24.15.0):

| # | Test | Result |
|---|---|---|
| 1 | Empty Trie: search, prefix and autocomplete return nothing | PASS |
| 2 | Empty or whitespace-only input is rejected safely | PASS |
| 3 | Exact search finds a stored word, not a bare prefix | PASS |
| 4 | Prefix “pen” returns both pen reports, pencil and pendant | PASS |
| 5 | Prefix “wa” returns wallet, watch, water bottle in order | PASS |
| 6 | Duplicate names share one terminal node with two IDs | PASS |
| 7 | Case-insensitive input | PASS |
| 8 | Spaces inside names preserved; extra spaces normalised | PASS |
| 9 | Nonexistent word and prefix | PASS |
| 10 | Deleting one duplicate keeps the other pen searchable | PASS |
| 11 | Deleting both pens: pencil and pendant remain, no nodes pruned | PASS |
| 12 | Deleting pendant prunes only its own branch (4 nodes) | PASS |
| 13 | Deleting a word that is a prefix of another (pen / pencil) | PASS |
| 14 | Deleting nonexistent reports changes nothing | PASS |
| 15 | Removing every word prunes the Trie back to the root | PASS |
| 16 | Re-inserting the same ID is rejected | PASS |
| 17 | Shared prefixes share nodes (node count) | PASS |
| 18 | Traversal lists all words alphabetically | PASS |
| 19 | Autocomplete equals a brute-force reference on 5,000 random names | PASS |

### 11.2 Unit tests — C++ (`campustrace --selftest`)
Compiled with MinGW g++ 6.3.0 using `-std=c++17 -Wall -Wextra -O2`, with **no warnings**. **13 of 13 checks passed**. They cover the empty Trie, empty input, the pen prefix, duplicates, case and spaces, prefix versus word, nonexistent words, returning one and then both pens, the unchanged node count, pruning exactly 4 nodes for pendant, deleting nonexistent reports, and full pruning to the root.

### 11.3 Browser tests
Automated end-to-end checks in headless Google Chrome (`tests/browser.check.js`): **46 of 46 checks passed**. They cover the dashboard, persistence, the visualizer, the scenario, the benchmark, presentation navigation, the team section (exact names and registration numbers), every local link and download, responsive layouts, dark mode and the browser console.

### 11.4 Performance benchmark (actual measurements)
Setup: seeded synthetic names (e.g. “blue water bottle pro 512”), 3 warm-up runs, then 21 timed trials per method. Browsers coarsen `performance.now()`, so each trial repeats the call until it lasts at least 2 ms and reports **time per call**. The table shows the median of the 21 trials, measured with Node v24.15.0 on the development laptop (`node tests/benchmark.node.js`). Both methods returned **identical result sets in every case**. Times are in milliseconds per search.

**Prefix “red water bottle” (selective)**

| Records | Trie build | Trie median | Linear median | Linear ÷ Trie | Trie nodes visited | Linear chars compared | Results |
|---|---|---|---|---|---|---|---|
| 100 | 0.52 | 0.0009 | 0.0012 | 1.3× | 5 | 120 | 0 |
| 1,000 | 2.56 | 0.0035 | 0.0100 | 2.9× | 29 | 1,209 | 2 |
| 10,000 | 33.15 | 0.0162 | 0.1206 | 7.4× | 83 | 12,026 | 27 |
| 50,000 | 218.03 | 0.0368 | 0.6577 | 17.9× | 184 | 59,465 | 115 |

**Prefix “blue wa” (moderately selective)**

| Records | Trie median | Linear median | Linear ÷ Trie | Results |
|---|---|---|---|---|
| 100 | 0.0020 | 0.0011 | 0.55× | 0 |
| 1,000 | 0.0039 | 0.0147 | 3.8× | 3 |
| 10,000 | 0.0623 | 0.1939 | 3.1× | 69 |
| 50,000 | 0.2982 | 1.2510 | 4.2× | 325 |

**Prefix “b” (matches about 21% of records)**

| Records | Trie median | Linear median | Linear ÷ Trie | Trie nodes visited | Results |
|---|---|---|---|---|---|
| 100 | 0.0428 | 0.0010 | 0.02× | 218 | 18 |
| 1,000 | 0.3364 | 0.0115 | 0.03× | 1,452 | 224 |
| 10,000 | 2.5518 | 0.1247 | 0.05× | 5,653 | 2,131 |
| 50,000 | 9.9952 | 0.7693 | 0.08× | 16,188 | 10,708 |

**Interpretation.**

- For a selective prefix the Trie visits a few hundred nodes, while the linear scan compares tens of thousands of characters. The Trie’s advantage grows with the dataset: from 1.3× at 100 records to about **18× at 50,000** records.
- For a one-letter prefix the Trie must traverse and collect a very large subtree (O(V + R) dominates). The plain loop over a contiguous array was **about 13× faster** at 50,000 records and faster still on small datasets. The Trie is not always faster.
- On the smallest dataset (100 records) the two methods are within microseconds of each other, and the linear scan can win.
- Building the Trie costs about 0.2–0.4 s for 50,000 names, paid once when data is loaded.
- Numbers vary between runs and machines. The in-browser benchmark lets the examiner reproduce them.

### 11.5 Functional, persistence and browser checks
See the table in Appendix A, produced by running `tests/browser.check.js`.

## 12. Limitations

1. **Memory overhead.** Each character is a node object with its own `Map` and `Set`.
2. **Spelling mistakes.** “walet” finds nothing. Matching is exact on the prefix.
3. **Prefix-only.** “bottle” does not find “water bottle”.
4. **LocalStorage.** Limited (about 5 MB), per browser and device, and lost if site data is cleared.
5. **No multi-user synchronisation.** Each visitor has a separate copy of the data.
6. **No ownership verification.** Anyone can mark an item as returned.
7. **Large result sets.** Very short prefixes make autocomplete visit large subtrees (shown in the benchmark). The dashboard limits suggestions to 8 to keep typing responsive.

## 13. Future Improvements (proposed, not implemented)

- **Radix tree compression**: merge single-child chains (d → a → n → t becomes “dant”) to reduce nodes.
- **Fuzzy search with Levenshtein distance**: traverse the Trie while maintaining one row of the edit-distance table per level, and prune branches whose minimum distance exceeds a threshold.
- **Word-level or suffix indexing**: insert every word of a name so that “bottle” finds “water bottle”.
- **Top-k caching**: store the best suggestions at each node to bound autocomplete time for short prefixes.
- **Database integration**: a server with a relational database for shared, durable records.
- **University authentication**: campus single sign-on so that reports belong to verified accounts.
- **QR-based item identification**: stickers that link an item to its registered owner.
- **Secure ownership verification**: private questions or staff confirmation before handover.

## 14. Conclusion

CampusTrace shows that choosing a data structure from the user’s actual query pattern leads to a simple and effective design. A Trie answers prefix queries by walking only the typed characters and exploring one subtree, which makes live autocomplete natural. Storing a set of report IDs at terminal nodes handles duplicate names cleanly, and bottom-up pruning keeps the structure minimal without damaging words that share prefixes. All operations were implemented in JavaScript and C++17 and verified with automated tests. The benchmark confirmed the expected advantage for selective prefixes, growing with dataset size, and also its limits for very short prefixes. The main weaknesses (memory use, typo sensitivity, prefix-only matching and single-device storage) have well-known remedies that form a clear path for future work.

## 15. References

1. Fredkin, E. (1960). Trie memory. *Communications of the ACM*, 3(9), 490–499. https://doi.org/10.1145/367390.367400
2. Knuth, D. E. (1998). *The Art of Computer Programming, Volume 3: Sorting and Searching* (2nd ed.), Section 6.3 “Digital Searching”. Addison-Wesley.
3. Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C. (2022). *Introduction to Algorithms* (4th ed.). MIT Press.
4. Sedgewick, R., & Wayne, K. (2011). *Algorithms* (4th ed.), Section 5.2 “Tries”. Addison-Wesley.
5. Morrison, D. R. (1968). PATRICIA—Practical Algorithm To Retrieve Information Coded in Alphanumeric. *Journal of the ACM*, 15(4), 514–534. https://doi.org/10.1145/321479.321481
6. Leis, V., Kemper, A., & Neumann, T. (2013). The adaptive radix tree: ARTful indexing for main-memory databases. *Proceedings of the IEEE 29th International Conference on Data Engineering (ICDE)*, 38–49.
7. Levenshtein, V. I. (1966). Binary codes capable of correcting deletions, insertions, and reversals. *Soviet Physics Doklady*, 10(8), 707–710.
8. MDN Web Docs. *Window: localStorage property*. https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
9. MDN Web Docs. *Performance: now() method*. https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
10. cppreference.com. *std::unique_ptr*. https://en.cppreference.com/w/cpp/memory/unique_ptr

---

## Appendix A — Browser test results

Run with `node tests/browser.check.js` in headless Google Chrome, with the site served over HTTP at desktop (1366 px), tablet (768 px) and phone (390 px) widths. Result: **46 of 46 checks passed**.

| Check | Result | Detail |
|---|---|---|
| Page loads with 12 demo reports | PASS | title="CampusTrace — Smart Lost & Found System", reports=12 |
| Trie rebuilt on load, node counter matches | PASS | 61 nodes |
| Search "pen" shows 4 reports (2 pens, pencil, pendant) | PASS | Trie prefix search “pen”: visited 11 nodes, 4 report(s), 0.100 ms. |
| Autocomplete suggestions for "pen" | PASS | pen, pencil, pendant |
| Case/space-insensitive search "  PEN " | PASS | 4 cards |
| Nonexistent item shows empty state | PASS |  |
| Empty search lists all active reports | PASS | 12 cards |
| Filter: found only | PASS | 6 found reports |
| Report found item → inserted & searchable | PASS | Saved CT-0013. Trie insert created 14 new node(s). |
| LocalStorage persistence after reload | PASS | 13 reports, "lap" → 1 |
| Return one pen → other pen still found | PASS | results CT-0002, CT-0003, CT-0004 |
| Return both pens → pencil & pendant remain | PASS | pencil, pendant |
| Returned filter shows returned history | PASS | 2 returned |
| Delete pendant report → record removed, 4 nodes pruned | PASS | 75 → 71 nodes |
| Reset demo data | PASS | 12 reports |
| Visualizer draws every real Trie node | PASS | 61 SVG nodes |
| Visualizer prefix "pen" animation completes with 3 matches | PASS | 14 steps, 11 visited |
| Visualizer exact search "pe" = not found (prefix only) | PASS |  |
| Visualizer insert "pens" creates exactly 1 node | PASS | 1 created |
| Visualizer traversal lists all words | PASS | 62 nodes traversed, 12 stored words listed in alphabetical order |
| Play / pause / reset controls | PASS | step 0 / 62 |
| Visualizer: interrupted delete is committed before next op | PASS | 4 nodes pruned; second delete reports “pendant” is not stored |
| Hidden toast does not overlap the page | PASS | visibility hidden |
| Scenario: 6 steps run | PASS |  |
| Scenario: "pen" → pen×2, pencil, pendant | PASS | Prefix “pen” → pen [S-01, S-02]; pencil [S-03]; pendant [S-04] |
| Scenario: return S-01 → S-02 still found | PASS | Removed S-01 → pruned 0 nodes. Exact search “pen” still finds: S-02. |
| Scenario: return S-02 → 0 pruned, pencil & pendant remain | PASS | Removed S-02 → pruned 0 nodes (the p-e-n path is still used). “pen” is no longer a word, but prefix “pen” still returns: pencil, pendant. |
| Scenario: delete pendant → only pencil under "pen" | PASS | pencil |
| Operation tabs (6) switch panels | PASS |  |
| Benchmark runs, results identical, chart drawn | PASS | 3 rows, 6 bars |
| Architecture diagram interactive (7 components) | PASS |  |
| Presentation: 12 slides, arrow keys, speaker notes | PASS | slide index after → = 1 |
| Team section: 4 exact members & reg. numbers | PASS | Muhammad Ayan F25607218; Waqar Ahmed F25607259; Muhammad Dawood F25607260; Haris Nawaz F25607227 |
| Team cards equally sized | PASS | widths 280/280/280/280, heights 219/219/219/219 |
| Footer lists all four members | PASS |  |
| No team/course placeholders left | PASS |  |
| Intro & closing slides list all four members | PASS |  |
| University, department, course & instructor shown (hero, team, footer, slide 1) | PASS |  |
| All local links/downloads return 200 | PASS | 13 URLs checked |
| All in-page anchors resolve | PASS |  |
| Desktop nav labels stay on one line | PASS |  |
| Dark mode toggle | PASS |  |
| No horizontal overflow at 390px | PASS | scrollWidth 390 / viewport 390 |
| No horizontal overflow at 768px | PASS | scrollWidth 753 / viewport 753 |
| Mobile menu opens | PASS |  |
| No JavaScript errors / failed requests in console | PASS |  |
