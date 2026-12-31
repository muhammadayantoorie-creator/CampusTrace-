# Five-minute presentation

Open the website and slides in separate tabs. The homepage example uses fixed sample data. You can practise without deleting any dashboard reports.

## 0:00–0:45    The problem    /    Slides 1–3

“Ma’am, suppose I lost a blue pen in the library. Another student found a black pen in a lab. If we search for pen, how can we find both reports and tell them apart?” Explain that each report has an ID, just as each student has a roll number.

## 0:45–1:35    Draw the tree    /    Slides 4–5

Start with an empty circle called the root. Draw p, e and n. Write two report IDs beside n. From n, draw one branch for c, i, l and another for d, a, n, t. Point to the split. This is why a Trie is a tree.

## 1:35–2:20    Add and remove    /    Slides 6–8

“Adding the second pen gives us another ID. We reuse the same letters. If both pens go back to their owners, we remove both IDs. We keep the letters because pencil and pendant still use them.”

## 2:20–3:45    Let the class predict    /    Slide 9 and website

Click Exact “pe” (0), Exact “pen” (2), then Starts with “pen” (4). Pause before the last click. Ask where the extra two results come from. Open Guided demo, load the sample reports and run steps 2 to 6. After both pens and the pendant leave, pencil remains.

## 3:45–4:30    Explain the timing    /    Slide 10

“A list checks every name. The tree can skip unrelated names. But if thousands of names match, it still has to collect them.” Mention that the scan won for “b” and the Trie won for “red water bottle” in our test.

## 4:30–5:00    Finish    /    Slides 11–12

“The demo saves reports in this browser. A real campus service needs shared storage and a way to check the owner. Our main lesson is that several reports can share a path without losing their separate identities.”

# Viva questions and answers

Try answering each question without looking. Then check your explanation against the example. You can also open Viva practice on the website.

## What is a Trie? Why is it non-linear?

A Trie stores words along paths. Each step adds a letter. A node can have several children. For example, after “pen” we can follow c or d.

## What is a terminal node? Can it have children?

It marks the end of a stored name. Yes. The n in “pen” holds IDs and still leads to “pencil” and “pendant”. A leaf is a node with no children.

## How do exact search, prefix search and autocomplete differ?

Exact search asks whether a whole name exists. Prefix search asks whether any name starts this way. Autocomplete lists those names. For “pe”, the answers are no, yes, and pen, pencil and pendant.

## How do we handle duplicate names?

A map connects each next letter to a child. A set holds the report IDs at the end of the name. A second pen adds an ID and creates no new letter nodes.

## How do we delete safely?

Remove one ID. Only remove a node when it has no IDs and no children. Work back towards the root. This is pruning. Removing “pendant” frees four letters if “pencil” remains.

## What does O(P + V + R) mean?

P counts typed letters, V extra nodes visited and R report IDs collected. For “pen” in the example, follow 3 letters, visit 7 more for “cil” and “dant”, then count 4 IDs. These counts describe work, not seconds.

## Why not use an array or hash table?

An unsorted array checks every name to collect all matches. A hash table is useful for a full name. With only a prefix, a plain hash table must check the keys. A Trie already groups names by their beginning.

## How does the code connect to the website?

HTML provides the controls. CSS styles them. JavaScript passes the search to the Trie and displays matching reports. The C++ program demonstrates the same logic separately. It does not run inside the website.
