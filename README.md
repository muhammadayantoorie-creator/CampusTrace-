# CampusTrace — Smart Lost & Found System

[Watch the project video on Google Drive](https://drive.google.com/file/d/1ixuNcPlPHK5KckYDw4VkDIh3T3QlQacb/view?usp=drive_link)

**Start here for the class presentation.** Open [the website](index.html) and compare Exact “pe”, Exact “pen” and Starts with “pen”. The sample gives 0, 2 and 4 reports. Choose Guided demo to test returns and deletion. Use the [speaking script](docs/demo-script.md) to rehearse.


> Lost something? Find it before you finish typing.

A **CS210 Data Structures and Algorithms (DSA)** project. National University of Technology (NUTECH), Department of Artificial Intelligence, BS-AI 2025 (B). Submitted to **Ms. Attia Shabbir**, December 2026. Selected data structure: **Trie (Prefix Tree)**.

## Team

| Name | Registration Number | Responsibility |
|---|---|---|
| Muhammad Ayan | F25607218 | Trie data structure (JavaScript) and unit tests |
| Waqar Ahmed | F25607259 | C++17 console program and self-tests |
| Muhammad Dawood | F25607260 | Website, dashboard and Trie visualizer |
| Haris Nawaz | F25607227 | Benchmark, complexity analysis, report and presentation |

All four members share equal credit for the project.
CampusTrace is a campus lost-and-found system whose item names are indexed in a **Trie (prefix tree)**, a non-linear data structure. The Trie gives live autocomplete while a student types.

## Features

| Area | What is implemented |
|---|---|
| Trie (`js/trie.js`) | `TrieNode` and `Trie` classes: `insert`, `search`, `startsWith`, `autocomplete`, `remove` with safe pruning, `traverse`. Multiple report IDs per terminal node. |
| Dashboard | Report lost or found items (name, category, location, date, description). Live autocomplete, lost/found and status filters, mark returned, delete, reset demo data. Data in LocalStorage; Trie rebuilt from active records on load. |
| Visualizer | SVG drawing of the real Trie with animated insert, exact search, prefix search, delete (with pruning preview) and traversal. Play, pause, step, reset and speed controls. |
| Scenario | Guided pen / pencil / pendant demo of duplicates and safe deletion. |
| Benchmark | Trie vs. linear scan on 100 to 50,000 seeded records. `performance.now()` medians with a result-equality check. |
| Presentation | 12 slides with speaker notes, keyboard navigation and fullscreen (`docs/presentation.html`), also as an editable PowerPoint file (`docs/CampusTrace-Presentation.pptx`). |
| C++17 | Menu-driven console program with the same Trie and a built-in self-test (`cpp/campustrace.cpp`). |
| Docs | Project report (PDF, Word, Markdown), PowerPoint presentation, algorithm pseudocode, 5-minute demo script. |

## Project structure

```
CampusTrace/
├── index.html              Main website (all sections)
├── css/style.css           Design system, light/dark themes
├── js/
│   ├── trie.js             Trie data structure (browser + Node)
│   ├── app.js              Dashboard, LocalStorage, site behaviour
│   ├── visualizer.js       SVG Trie visualizer + demo scenario
│   └── benchmark.js        Trie vs linear benchmark
├── assets/
│   ├── favicon.svg
│   └── fonts/                Self-hosted web fonts (OFL 1.1, see LICENSE.md)
├── cpp/campustrace.cpp     C++17 console implementation
├── docs/
│   ├── report.md           Academic report (editable)
│   ├── CampusTrace-Report.pdf  Same report as PDF
│   ├── presentation.html   Slide deck with speaker notes
│   ├── CampusTrace-Presentation.pptx  Same deck as PowerPoint
│   ├── algorithms.md       Pseudocode for every operation
│   └── demo-script.md      5-minute presentation + live demo script
├── downloads/CampusTrace-source.zip   Full source archive
├── tests/
│   ├── trie.test.js        19 unit tests (Node, no dependencies)
│   ├── benchmark.node.js   Command-line benchmark
│   └── browser.check.js    Headless-Chrome end-to-end checks
└── README.md
```

## Run locally

The site is fully static. Opening `index.html` directly works in Chrome and Edge. It needs no internet connection: the fonts are stored in `assets/fonts/`. A local server is closer to GitHub Pages:

```bash
cd CampusTrace
python -m http.server 8000        # then open http://localhost:8000
# or
npx serve .
```

## Tests

```bash
node tests/trie.test.js            # 19 unit tests for the Trie
node tests/benchmark.node.js       # benchmark tables in the terminal
node tests/browser.check.js        # end-to-end checks in headless Chrome (needs Chrome or Edge)
```

C++:

```bash
cd cpp
g++ -std=c++17 -Wall -Wextra -O2 campustrace.cpp -o campustrace
./campustrace --selftest           # 13 checks
./campustrace                      # interactive menu
```

## Deploy to GitHub Pages

1. Create a new public repository on GitHub, e.g. `campustrace`.
2. Upload the **contents** of the `CampusTrace/` folder (so `index.html` is at the repository root), or push with git:
   ```bash
   cd CampusTrace
   git init
   git add .
   git commit -m "CampusTrace DSA project"
   git branch -M main
   git remote add origin https://github.com/<your-username>/campustrace.git
   git push -u origin main
   ```
3. On GitHub open **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After about a minute the site is live at `https://<your-username>.github.io/campustrace/`.

All paths are relative, so the site works from a sub-path without changes.

## Known limitations

- Trie memory overhead (one node per character).
- No typo tolerance and prefix-only matching (“bottle” does not find “water bottle”).
- LocalStorage is per browser: no multi-user sync and no ownership verification.

## License

Academic project. Free to read and learn from.
