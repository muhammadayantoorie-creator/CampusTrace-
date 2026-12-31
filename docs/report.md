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

A student loses a blue pen in the library. Someone else finds a black pen in a lab. Both reports use the name “pen”. CampusTrace lets students search for the name and check the location and description of each item.

The project uses a **Trie**, a tree that stores words one letter at a time. Words that start alike use the same path. A number called a report ID tells us which report belongs to which item. We built the tree in JavaScript for the website and in C++17 for a console program.

**One search, three questions**

| Question | Sample result | Reason |
|---|---|---|
| Is “pe” a complete name? | 0 reports | No name ends here. |
| Is “pen” a complete name? | 2 reports | Two reports end here. |
| What starts with “pen”? | 4 reports | Two pens, a pencil and a pendant match. |

We tested the operations and compared the tree with a list of 50,000 sample reports. The tree was faster when few names matched. The list was faster for “b”, which matched over 10,000 reports. Section 11 shows the measurements.

The prototype saves reports in one browser. A shared campus service would need a central database.

---

## 1. Introduction

A prefix is the beginning of a word. For example, “pe” is a prefix of “pen”, “pencil” and “pendant”. Our main question was how to find names while a student is still typing.

CampusTrace has two parts. The dashboard keeps each report and its details. The Trie acts like an index at the back of a book. It tells the dashboard which reports to open.

## 2. Problem Statement

A report in a group chat can be hard to find if the owner checks a different group. A paper register can keep the reports together, but finding every match means checking each entry. Even after finding a match, a student needs to know whether someone has already collected the item.

Consider these two records from the demo.

| Report ID | Item and status | Details |
|---|---|---|
| CT-0001 | Lost pen | Blue ballpoint, Main Library |
| CT-0002 | Found pen | Black gel pen, Computer Lab 3 |

The same name appears twice. The system must keep both reports separate. If the owner collects the black pen, the blue pen should still appear in searches.

## 3. Objectives

1. Let a student add, search and return items in a browser.
2. Use a Trie to suggest names as the student types.
3. Keep reports with identical names separate by assigning each one an ID.
4. Show how the tree changes during each operation.
5. Test the JavaScript and C++ versions and compare the Trie with a list.

## 4. Selected Data Structure: the Trie

A **Trie** (pronounced “try”) is a tree for storing and finding words. Each point in a tree is a **node**. A line connecting two nodes is an **edge**.

- The **root** is where every search starts. It represents an empty name.
- Each step follows one letter to the next node, called a **child**.
- A **terminal node** marks a complete name. In our project it holds one or more report IDs.

Words with a common beginning share the nodes of that beginning. For example, *pen*, *pencil* and *pendant* share p → e → n.

**Why is the Trie non-linear?** After “pen”, we can follow c towards “pencil” or d towards “pendant”. One node can have several children. In a linked list, each item has only one next link.

**Can a name end in the middle of a path?** Yes. The n in “pen” holds the two pen IDs. It also has children for longer names. This explains how the same path can be both a complete name and a prefix.

| Part of a node | What it does |
|---|---|
| children | Links each next letter to a child. |
| ids | Keeps a separate ID for every report ending here. |
| parent | Lets JavaScript step back when removing unused letters. |
| uid | Lets the website identify a node in the drawing. |

## 5. Why We Chose a Trie

Imagine searching for “pen” in an unsorted list. To find all the matches we have to check every report, including “wallet” and “phone”. A Trie lets us follow p, e and n. As soon as we follow e, we leave the branch for “phone” behind.

The tree takes extra memory for links between letters. We chose it because the dashboard offers suggestions with each keystroke. Section 10 compares the alternatives.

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

1. **Input.** A student types “ PEN ”. The website removes spaces at the ends and changes capital letters to lower case.
2. **Search.** The tree follows p, e and n. It finds two IDs at n and two more on the branches below it.
3. **Display.** The dashboard uses the IDs to fetch the four reports. Each card shows the location, date and description.
4. **Update.** When a student marks a report as returned, the dashboard keeps its history and removes its ID from the active search tree.

## 7. Algorithms and Pseudocode

Pseudocode describes the steps of an algorithm in plain language. WALK means “start at the root and follow one letter at a time”. If a link is missing, the walk fails. In the examples below, L counts letters in a name and P counts letters in a prefix. Section 9 explains the other symbols.

### 7.1 Insertion — O(L)
Insert “pen” once to create three nodes. Insert another pen to add an ID at n. The second report needs no new letters.

```
INSERT(word, id):
    node <- root
    for each ch in normalize(word):
        if ch not in node.children: node.children[ch] <- new TrieNode
        node <- node.children[ch]
    node.ids.add(id)
```

### 7.2 Exact search — O(L)
Follow p and e. The path exists, but no report ends there. Exact search for “pe” fails. One more letter reaches “pen” and its two IDs.

```
SEARCH(word):
    node <- root
    for each ch in normalize(word):
        if ch not in node.children: return NOT FOUND
        node <- node.children[ch]
    return node.ids if node.ids not empty else NOT FOUND
```

### 7.3 Prefix search — O(P)
Ask whether any name starts with “pe”. The path exists, so the answer is yes. This operation only answers yes or no.

```
STARTS_WITH(prefix): return WALK(normalize(prefix)) != NULL
```

### 7.4 Autocomplete — O(P + V + R)
Start at “pen”. Collect its two IDs. Follow one branch to “pencil”, come back and follow the next to “pendant”. Exploring one branch before moving to the next is depth-first search (DFS).

```
AUTOCOMPLETE(prefix):
    node <- WALK(prefix);  if node = NULL: return []
    depth-first traverse node's subtree in sorted character order;
    for every terminal node reached, output (prefix + path, ids)
```

### 7.5 Deletion with safe pruning — O(L)
Return both pens. Their IDs disappear, but “pencil” and “pendant” still need the path. Delete “pendant” next. We can now remove t, n, a and d in that order. This cleanup is called pruning.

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
Start at the root and visit every branch. Record each complete name and its IDs. This lists all the names in the tree.

```
TRAVERSE(node, word):
    if node.ids not empty: output(word, node.ids)
    for ch in sorted(node.children): TRAVERSE(node.children[ch], word + ch)
```

Full pseudocode is in `docs/algorithms.md`.

## 8. Implementation

### 8.1 How the website works

HTML provides the forms and buttons. CSS controls their layout and colours. JavaScript connects these controls to the Trie. All files, including fonts, come with the project.

### 8.2 The search tree in JavaScript

In `js/trie.js`, a Map pairs each letter with its child node. A Set keeps the report IDs at the end of a name. A Set stores each ID only once, so entering the same ID twice cannot create an extra match.

### 8.3 The dashboard

The browser saves records in localStorage. When the page opens, `js/app.js` rebuilds the tree from active reports. Typing in the dashboard shows up to eight suggested names. The list below the suggestions shows all matching reports that pass the filters.

### 8.4 The visualizer

The visualizer draws a separate tree. Choose “Exact search” for “pe” and step through the letters. Then try “Prefix / Autocomplete”. Both searches reach e. Only autocomplete continues to the longer names. Experiments here leave the dashboard unchanged.

### 8.5 The C++17 program

The console program in `cpp/campustrace.cpp` uses the same rules. A map keeps the next letters in order. A set keeps the report IDs. During deletion, the program checks each node on the way back to the root. It removes an empty node only if it has no children.

## 9. Time and Space Complexity

Big O tells us how the work grows as the input grows. It does not measure seconds. O(P) means that doubling the prefix length can double the number of letters we follow.

**Count the steps for “pen”.** We follow 3 letters (P). Below n we visit 3 more letters for “cil” and 4 for “dant”, so V is 7. We collect 4 report IDs (R). Reaching the prefix and listing its matches are separate parts of the work.

L is the full name length. N counts all nodes, including the root. The table assumes a fixed alphabet and counts tree operations. Copying IDs for an exact match also costs time for each ID copied.

| Operation | Time | Explanation |
|---|---|---|
| Insertion | O(L) | one child lookup or creation per character |
| Exact search | O(L) | one child lookup per character |
| Prefix lookup | O(P) | walk the prefix only |
| Deletion | O(L) | walk down, prune at most L nodes on the way back |
| Autocomplete | O(P + V + R) | walk prefix, visit V subtree nodes, copy R IDs |
| Traversal | O(N + R) | each node once |

**Memory.** Count only the letter nodes. “pen” needs 3. “pencil” reuses them and adds 3. “pendant” adds 4. That makes 10 letter nodes plus the root. A second pen adds one ID. Memory grows with the number of nodes and report IDs.

## 10. Comparison with Other Data Structures

| Structure | How it finds “pen” matches | Main trade-off |
|---|---|---|
| Trie | Follows p, e and n, then checks the branches below. | Extra memory for links. |
| Unsorted array | Checks the start of each name. | Simple and fast for small lists. |
| Linked list | Follows links from one report to the next. | Must visit each report to find every match. |
| Hash table | Looks up an exact name using a key. | A prefix needs a scan without another index. |
| Sorted array | Checks the middle to narrow the search. | A new entry may shift other entries. |
| Balanced search tree | Uses alphabetical order to narrow the search. | Insertions may require rearranging the tree. |
| Radix tree | Groups a chain of letters into one link. | Uses fewer nodes but updates are harder. |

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
Chrome passed **48 of 48 checks** in `tests/browser.check.js`. These included the three homepage searches, the code and practice panels, saving reports, returning items, stepping through the tree, using the slides and opening the site on small screens.

### 11.4 Search performance on synthetic reports

We compared the Trie with a linear scan, which checks each name in a list. We used computer-generated names so both methods searched the same records. Both returned the same IDs in every test.

After three practice runs, we timed each method 21 times in Node.js v24.15.0. We sorted the times and used the middle value, called the **median**. The tables show milliseconds per search. A smaller time is faster. The build column shows the separate cost of creating the tree.

**How to read the ratio.** Divide the scan time by the Trie time. Above 1 means the Trie was faster. Below 1 means the scan was faster.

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

**What do the results mean?**

- At 50,000 records, “red water bottle” matched 115 reports. The scan took 0.6577 ms and the Trie took 0.0368 ms. Dividing gives about 18, so the Trie was about 18 times faster in this test.
- At the same size, “b” matched 10,708 reports. The tree had to visit many branches. The scan took 0.7693 ms and the Trie took 9.9952 ms. This time the scan was about 13 times faster.
- The browser can repeat this comparison. Times vary by device and by the prefix chosen.

## 12. Limitations

1. “walet” misses “wallet” because the letters must match.
2. “bottle” misses “water bottle” because we search from the beginning.
3. A short prefix may produce many results. Collecting them takes time.
4. Each node needs memory for its links and report IDs.
5. Reports stay in one browser. Clearing site data can erase them.
6. The demo cannot verify that a person owns an item.

## 13. Future Improvements

A campus service would first need a shared database so students could see the same reports. University accounts and a staff check could help prevent someone from collecting another person’s item.

Later versions could suggest corrections for small spelling mistakes and search every word of an item name. These features are outside the current prototype.

## 14. Conclusion

The pen example shows why we chose a Trie. Three names share one beginning, yet the system can tell four reports apart. Returning both pens removes their IDs while leaving “pencil” and “pendant” searchable.

The timing tests also show a limit. A Trie works well when it can skip most names. A simple list can be faster when the search returns a large part of the data.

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
