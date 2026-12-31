# CampusTrace — Five-Minute Presentation and Live Demo Script

CS210 Data Structures and Algorithms (DSA) · NUTECH, Department of Artificial Intelligence · Submitted to Ms. Attia Shabbir

**Before you start (2 minutes before your turn)**

1. Open `index.html` through a local server (see README) or the GitHub Pages link.
2. Scroll to **Live Demo** and click **Reset demo data**, then confirm. This gives you the 12 known reports.
3. In the **Visualizer**, click **Reload demo words**.
4. Open `docs/presentation.html` in a second tab. Press **F** for fullscreen.
5. Optional: have a terminal open in `cpp/` with the program already compiled.

---

## 0:00 – 0:40 · Introduction (slides 1–3)

> “We are Muhammad Ayan, Waqar Ahmed, Muhammad Dawood and Haris Nawaz. Our project is CampusTrace, a smart lost-and-found system for our campus. Today, lost items are posted in WhatsApp groups and written in registers. Messages get buried, and nobody can search them. CampusTrace stores every report in one place and indexes the item names in a **Trie**, a non-linear data structure, so items appear while you are still typing.”

Press **→** through slides 2 and 3.

## 0:40 – 1:40 · The data structure (slides 4–5)

> “A Trie is a tree where every edge is one character. The root is empty. pen, pencil and pendant share the nodes p, e and n, so the shared beginning is stored once. The node where a word ends is a terminal node. In our project it stores the IDs of all reports with that name, so two pens share one node holding two IDs.”
>
> “We chose a Trie because students type the beginning of a name. A Trie reaches any prefix in O(P) steps, no matter how many reports exist. A hash table cannot do prefix search without scanning everything.”

## 1:40 – 3:40 · Live demonstration (switch to the website)

**Step 1 — Dashboard search (30 s)**
Scroll to **Live Demo**. Type `p`, then `e`, then `n` slowly.
> “After each letter, the suggestions come from `trie.autocomplete()`. For ‘pen’ we get pen with 2 reports, pencil and pendant: four reports. The info line shows how many Trie nodes were visited.”

**Step 2 — Add a report (30 s)**
In the form choose **I found an item**, name `Laptop Charger`, category Electronics, location `Computer Lab 1`. Click **Save**.
> “The name is normalised to lower case and inserted. The message shows how many new nodes were created.”
Type `lap` in the search box to show it appears.

**Step 3 — Return one duplicate (20 s)**
Clear the search, type `pen`. On the first **pen** card click **Mark returned**.
> “That report’s ID is removed from the Trie. The other pen report is still found, because the terminal node still holds its ID. No nodes were pruned.”

**Step 4 — Visualizer (40 s)**
Click **Visualise this search** (or scroll to **Visualizer**). Type `pen`, click **Prefix / Autocomplete**, then **Pause** and use **Step**.
> “Purple shows the path being walked character by character. Amber nodes are matches. Only the pen subtree is visited; the phone branch is never touched.”

**Step 5 — Safe deletion (20 s)**
Scroll to **Demonstration Scenario** and click steps **1 → 6** in order. Point at step 5.
> “Deleting pendant removes only d, a, n, t. The shared p, e, n path stays because pencil still needs it.”

## 3:40 – 4:30 · Complexity and performance (slide 10)

> “Insert, search and delete are O(L). Prefix lookup is O(P). Autocomplete is O(P + V + R). We measured real times on 100 to 50,000 generated records with the same benchmark code that runs on the website, using the median of repeated trials. For a specific prefix like ‘red water bottle’, the Trie was about 18 times faster at 50,000 records. For the single letter ‘b’, the linear scan was faster, because the Trie had to visit a huge subtree. So the Trie is not always faster; it is best when the prefix is selective.”

(If time allows: in **Benchmark**, type `red water bottle` and click **Run benchmark**.)

## 4:30 – 5:00 · Limitations and conclusion (slides 11–12)

> “Limitations: Tries use a lot of memory, they cannot correct typos, they only match from the start, and LocalStorage is per device. Future work: a radix tree, fuzzy search with Levenshtein distance, a shared database with university login, and QR-based ownership verification. Thank you. We are happy to answer questions.”

---

### Backup: C++ demo (if asked)

```
cd cpp
g++ -std=c++17 -Wall -O2 campustrace.cpp -o campustrace
./campustrace --selftest      # prints 13 PASS lines
./campustrace                 # menu: 4 -> pen ; 8 shows the Trie
```
