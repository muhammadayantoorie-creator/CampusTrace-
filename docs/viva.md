# CampusTrace — Viva Questions and Answers

Team: Muhammad Ayan (F25607218), Waqar Ahmed (F25607259), Muhammad Dawood (F25607260), Haris Nawaz (F25607227) · CS210 Data Structures and Algorithms (DSA), NUTECH · Submitted to Ms. Attia Shabbir

Short answers you can say in one or two breaths. L = word length, P = prefix length.

## A. Basics of the Trie

**1. What is a Trie?**
A tree for storing strings in which each edge represents one character. The path from the root to a node spells a prefix. It is also called a prefix tree or digital tree.

**2. Where does the name come from?**
From “re**trie**val”. Edward Fredkin used the name in 1960.

**3. Why is a Trie non-linear?**
Its elements are not arranged in one sequence. Each node can have many children, so the data forms a hierarchy (a rooted tree), not a line like an array or linked list.

**4. What does the root node store?**
No character. It represents the empty string and is the starting point of every operation.

**5. What is stored in each node in your project?**
A map from character to child node, a set of report IDs, and (in JavaScript) a parent pointer and a unique ID used for drawing.

**6. What is a terminal node / end-of-word marker?**
A node where a stored word ends. In CampusTrace a node is terminal when its set of report IDs is not empty. A simple Trie uses a boolean `isEnd` instead.

**7. Why do you need an end-of-word marker at all?**
Without it you cannot tell “pen” (a stored word) from “pe” (just a prefix of pen). Both are paths in the tree.

**8. What are shared prefixes?**
Words that begin with the same characters use the same nodes. pen, pencil and pendant all share p → e → n, so those three nodes are stored once.

**9. Is a Trie a binary tree?**
No. A node can have as many children as there are distinct next characters.

**10. What is the height of a Trie?**
The length of the longest stored word (plus the root level).

## B. Project choices

**11. Why did you choose a Trie for lost and found?**
Students type the beginning of an item name. A Trie answers “which items start with this?” by walking only the typed characters and then exploring one subtree. That is exactly autocomplete.

**12. Why not use an array?**
An array has to compare the prefix with every stored name, which is O(n · P). The Trie’s walk is O(P) whatever n is. For small data an array is fine, and my benchmark shows this.

**13. Why not use a hash table?**
A hash table is excellent for exact lookups, but hashing scrambles strings, so it cannot answer prefix queries without scanning every key. Autocomplete is the main feature, so a hash table alone does not fit.

**14. Do you use a hash table anywhere?**
Yes. The Trie returns report IDs, and a `Map` from ID to record finds each full record in O(1) average time. Each structure does the job it is best at.

**15. Why not a binary search tree?**
A balanced BST can do prefix range queries in O(L log n + k), but each comparison compares whole strings. A Trie compares one character per level and does not depend on n.

**16. How do you handle duplicate item names?**
Each terminal node stores a set of report IDs. Two “pen” reports share one path and one terminal node that holds two IDs.

**17. What happens when one of two duplicate reports is returned?**
Only that ID is removed. The node still holds the other ID, so it stays terminal and nothing is pruned. The other pen is still searchable.

**18. How do you handle uppercase letters and extra spaces?**
Every input goes through `normalize()`: lower case, trim, and collapse repeated spaces. “  Water BOTTLE” and “water bottle” follow the same path.

**19. Can item names contain spaces?**
Yes. A space is treated like any other character and gets its own edge. “id card” has a space edge between d and c.

**20. Where is the data stored?**
Full records are stored as JSON in the browser’s LocalStorage. The Trie is not saved. It is rebuilt from active records every time the page loads.

**21. Why rebuild instead of saving the Trie?**
Rebuilding is O(total characters) and very fast for campus-sized data. It avoids serialising pointers and keeps one source of truth: the records.

**22. Why are returned items removed from the Trie?**
Students searching want items that are still lost or found. The record is kept for history and can be shown with the status filter, but it no longer appears in search.

## C. Operations

**23. How does insertion work?**
Start at the root. For each character, follow the existing child or create a new one. At the last node, add the report ID. Time O(L).

**24. How does exact search work?**
Follow one edge per character. If an edge is missing, the word is not stored. At the end, the word exists only if the node holds IDs. Time O(L).

**25. How does prefix search (startsWith) differ from exact search?**
It only needs the path to exist. The final node does not have to be terminal. Time O(P).

**26. How does autocomplete work?**
Walk to the prefix node in O(P), then do a depth-first traversal of that subtree, collecting every terminal node’s word and IDs. Children are visited in sorted order, so results are alphabetical.

**27. How does deletion work?**
Walk to the terminal node and remove the report ID. If the node now has no IDs and no children, delete it from its parent. Repeat upward, stopping at the first node that is still terminal or still has another child. Time O(L).

**28. What happens if you delete a word that is a prefix of another word, like “pen” when “pencil” exists?**
The pen node loses its IDs but still has a child (c), so it is not pruned. pencil is unaffected.

**29. What happens if you try to delete something that does not exist?**
The walk fails or the ID is not in the set, so the function returns “not found” and changes nothing. A test checks this.

**30. What is traversal used for?**
Listing every stored name in alphabetical order. It is a pre-order depth-first search from the root.

## D. Complexity

**31. What is the time complexity of insert, search and delete?**
O(L) each, where L is the word length. They do not depend on the number of stored items.

**32. What is the complexity of autocomplete?**
O(P + V + R): P to reach the prefix node, V for the subtree nodes visited, and R for the report references returned.

**33. What is the space complexity?**
O(total characters of all stored words) in the worst case, which is when no prefixes are shared. Shared prefixes reduce it. Each node also carries the overhead of its children structure.

**34. Is the Trie always faster than a linear search?**
No. In our benchmark at 50,000 records, the Trie was about 18 times faster for the prefix “red water bottle”. For the one-letter prefix “b”, which matches about 21% of the records, the linear scan was about 13 times faster, because the Trie had to traverse a huge subtree. The Trie wins when the prefix is selective.

**35. How did you measure performance fairly?**
The same seeded synthetic data for both methods. `performance.now()` timing with enough repeats per trial to beat coarse browser timers, warm-up runs, the median of repeated trials, and a check that both methods return exactly the same IDs.

## E. Limitations and improvements

**36. What are the disadvantages of a Trie?**
High memory use (one node per character, each with its own map). No typo tolerance. Matching only from the start of a name. More complex code than a list.

**37. How can memory usage be improved?**
Use a radix (compressed) tree that merges chains of single-child nodes into one edge labelled with a string. Other options are arrays instead of maps for small alphabets, or a ternary search tree.

**38. What is a radix tree?**
A compressed Trie. A chain such as d → a → n → t, which has no branches, becomes one edge labelled “dant”. It does the same operations with far fewer nodes.

**39. How would you handle spelling mistakes?**
Fuzzy search: traverse the Trie while computing Levenshtein (edit) distance row by row, and keep branches whose distance is still within a limit such as 1 or 2. This is proposed, not implemented.

**40. How would you search in the middle of a name, like “bottle” for “water bottle”?**
Insert every word of the name (or every suffix) into the Trie, pointing to the same report ID. This is proposed, not implemented.

**41. What would make this usable by the whole university?**
A shared database and server instead of LocalStorage, university login, QR tags on items, and ownership verification before handover. All of these are future work.

**42. Why did you also write a C++ version?**
To show the same data structure with explicit memory management. It uses `std::unique_ptr` so pruned nodes are freed automatically, and it includes a built-in self-test.
