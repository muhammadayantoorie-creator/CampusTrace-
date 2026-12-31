# CampusTrace — Algorithms and Pseudocode

Notation: **L** = length of the word, **P** = length of the prefix, **V** = descendant nodes visited below the prefix node, **R** = report references returned, **N** = total nodes in the Trie, **Σ** = alphabet size.

All inputs are first passed through `normalize()`: convert to lower case, trim leading and trailing spaces, and collapse repeated spaces into one.

## Node structure

```
TrieNode:
    children : map from character -> TrieNode   (only existing edges)
    ids      : set of report IDs whose item name ends at this node
    parent   : TrieNode (JavaScript version, used for bottom-up pruning)

A node is TERMINAL (end of word) when ids is not empty.
```

## 1. Insertion — O(L)

```
INSERT(word, id):
    word <- normalize(word)
    if word is empty: return FAILURE
    node <- root
    for each character ch in word:
        if ch not in node.children:
            node.children[ch] <- new TrieNode(parent = node)
        node <- node.children[ch]
    node.ids.add(id)                  // marks end of word; duplicates share this node
    return SUCCESS
```

Space: at most L new nodes. Reinserting an existing name creates no nodes; it only adds an ID.

## 2. Exact search — O(L)

```
SEARCH(word):
    node <- root
    for each character ch in normalize(word):
        if ch not in node.children: return NOT FOUND
        node <- node.children[ch]
    if node.ids is empty: return NOT FOUND        // path exists, but only as a prefix
    return node.ids
```

## 3. Prefix search (startsWith) — O(P)

```
STARTS_WITH(prefix):
    node <- root
    for each character ch in normalize(prefix):
        if ch not in node.children: return FALSE
        node <- node.children[ch]
    return TRUE
```

## 4. Autocomplete — O(P + V + R)

```
AUTOCOMPLETE(prefix, limit):
    node <- WALK(prefix)                         // O(P)
    if node = NULL: return []
    results <- []
    stack <- [(node, prefix)]
    while stack not empty and |results| < limit:  // O(V)
        (cur, word) <- stack.pop()
        if cur.ids not empty:
            results.append((word, cur.ids))       // O(R) in total
        for ch in children of cur, in REVERSE sorted order:
            stack.push((cur.children[ch], word + ch))
    return results                                // alphabetical order
```

Pushing children in reverse order makes the smallest character pop first, so results come out alphabetically.

## 5. Deletion of one report with safe pruning — O(L)

```
REMOVE(word, id):
    node <- WALK(normalize(word))
    if node = NULL or id not in node.ids: return FALSE
    node.ids.remove(id)
    // prune upward only while the node is useless
    while node != root and node.ids is empty and node.children is empty:
        parent <- node.parent
        parent.children.remove(node.char)
        node <- parent
    return TRUE
```

Why it is safe:

- If another report has the same name, `ids` is not empty, so nothing is pruned.
- If the word is a prefix of another word (pen and pencil), the node has children, so nothing is pruned.
- Pruning stops at the first ancestor that is terminal or has another child, so other words are never damaged.

The C++ version does the same thing recursively. Each call returns `true` when its caller should erase that child.

## 6. Traversal — O(N + R)

```
TRAVERSE(node, word):
    if node.ids not empty: output(word, node.ids)
    for ch in sorted(node.children):
        TRAVERSE(node.children[ch], word + ch)

TRAVERSE(root, "")
```

## Complexity summary

| Operation | Time | Extra space |
|---|---|---|
| Insert | O(L) | up to L new nodes |
| Exact search | O(L) | O(1) |
| Prefix lookup | O(P) | O(1) |
| Autocomplete | O(P + V + R) | O(depth + R) |
| Delete one report | O(L) | frees up to L nodes |
| Traversal | O(N + R) | O(max L) recursion |

Child lookup cost: O(1) average with a hash map (JavaScript `Map`) or a fixed array; O(log Σ) with a balanced tree map (C++ `std::map`). Σ is small, so it is usually treated as a constant.

## Linear baseline used in the benchmark — O(n · P)

```
LINEAR_PREFIX(records, prefix):
    result <- []
    for each record r in records:                    // n records
        if r.name starts with prefix (compare up to P characters):
            result.append(r.id)
    return result
```
