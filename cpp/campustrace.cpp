/*
 * CampusTrace — Smart Lost & Found System
 * C++17 console implementation of the Trie (Prefix Tree)
 * Course: CS210 Data Structures and Algorithms (DSA)
 * National University of Technology (NUTECH), Department of Artificial Intelligence
 * Class: BS-AI 2025 (A)   Submitted to: Ms. Attia Shabbir   December 2026
 *
 * Team:
 *   Muhammad Ayan    F25607218
 *   Waqar Ahmed      F25607259
 *   Muhammad Dawood  F25607260
 *   Haris Nawaz      F25607227
 *
 * Build:   g++ -std=c++17 -Wall -Wextra -O2 campustrace.cpp -o campustrace
 * Run:     ./campustrace            (interactive menu)
 *          ./campustrace --selftest (automated checks, exits 0 on success)
 *
 * Design
 *  - Each TrieNode owns its children through std::unique_ptr, so memory is
 *    released automatically when a node (or the whole Trie) is destroyed.
 *  - children is a std::map<char, ...>: only existing edges use memory and
 *    iteration is in sorted order, which makes autocomplete alphabetical.
 *  - A node stores the SET of report IDs whose item name ends there. A node
 *    with a non-empty set is a terminal (end-of-word) node. Duplicate names
 *    ("pen" reported twice) share one path and one terminal node.
 */
#include <algorithm>
#include <cctype>
#include <iomanip>
#include <iostream>
#include <map>
#include <memory>
#include <set>
#include <sstream>
#include <string>
#include <vector>

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Lower-case, trim, and collapse runs of whitespace into a single space.
std::string normalize(const std::string& raw) {
    std::string out;
    bool pendingSpace = false;
    for (unsigned char c : raw) {
        if (std::isspace(c)) {
            pendingSpace = !out.empty();
        } else {
            if (pendingSpace) { out.push_back(' '); pendingSpace = false; }
            out.push_back(static_cast<char>(std::tolower(c)));
        }
    }
    return out;
}

// ---------------------------------------------------------------------------
// Trie
// ---------------------------------------------------------------------------

struct TrieNode {
    std::map<char, std::unique_ptr<TrieNode>> children;  // character edges
    std::set<std::string> ids;                            // report IDs ending here
    bool isTerminal() const { return !ids.empty(); }
};

struct Match {
    std::string word;
    std::set<std::string> ids;
};

class Trie {
public:
    Trie() : root(new TrieNode()), nodeCount(1) {}

    // INSERT — O(L): one step per character, creating nodes only when missing.
    bool insert(const std::string& raw, const std::string& id) {
        std::string word = normalize(raw);
        if (word.empty()) return false;
        TrieNode* node = root.get();
        for (char ch : word) {
            std::unique_ptr<TrieNode>& child = node->children[ch];
            if (!child) { child.reset(new TrieNode()); ++nodeCount; }
            node = child.get();
        }
        return node->ids.insert(id).second;  // false if this ID was already there
    }

    // EXACT SEARCH — O(L): returns the report IDs stored for exactly this word.
    std::set<std::string> search(const std::string& raw) const {
        const TrieNode* n = walk(normalize(raw));
        return n ? n->ids : std::set<std::string>{};
    }

    // PREFIX CHECK — O(P): true if any stored word starts with the prefix.
    bool startsWith(const std::string& raw) const {
        std::string p = normalize(raw);
        return !p.empty() && walk(p) != nullptr;
    }

    // AUTOCOMPLETE — O(P + V + R): walk to the prefix node, then DFS its subtree.
    std::vector<Match> autocomplete(const std::string& raw, std::size_t* visited = nullptr) const {
        std::vector<Match> out;
        std::string word = normalize(raw);
        if (word.empty()) return out;
        const TrieNode* start = walk(word);
        if (!start) return out;
        std::size_t count = 0;
        collect(start, word, out, count);
        if (visited) *visited = word.size() + count;
        return out;
    }

    // DELETE ONE REPORT — O(L): remove the ID, then prune nodes nobody needs.
    // Returns the number of nodes freed, or -1 if the word/ID was not found.
    int remove(const std::string& raw, const std::string& id) {
        std::string word = normalize(raw);
        if (word.empty()) return -1;
        bool removed = false;
        int before = static_cast<int>(nodeCount);
        removeRec(root.get(), word, 0, id, removed);
        return removed ? before - static_cast<int>(nodeCount) : -1;
    }

    // TRAVERSAL — O(N + R): every stored word in alphabetical order.
    std::vector<Match> all() const {
        std::vector<Match> out;
        std::string word;
        std::size_t count = 0;
        collect(root.get(), word, out, count);
        return out;
    }

    // Print the structure as an indented tree (for teaching / debugging).
    void print(std::ostream& os) const { printRec(os, root.get(), "", 0); }

    std::size_t nodes() const { return nodeCount; }

private:
    std::unique_ptr<TrieNode> root;
    std::size_t nodeCount;

    const TrieNode* walk(const std::string& text) const {
        const TrieNode* node = root.get();
        for (char ch : text) {
            auto it = node->children.find(ch);
            if (it == node->children.end()) return nullptr;  // path breaks here
            node = it->second.get();
        }
        return node;
    }

    // Depth-first collection; std::map iterates children in sorted order.
    void collect(const TrieNode* node, std::string& word, std::vector<Match>& out,
                 std::size_t& visited) const {
        if (node->isTerminal()) out.push_back(Match{word, node->ids});
        for (const auto& kv : node->children) {
            ++visited;
            word.push_back(kv.first);
            collect(kv.second.get(), word, out, visited);
            word.pop_back();
        }
    }

    // Returns true when the CALLER should erase this child (it became useless).
    bool removeRec(TrieNode* node, const std::string& w, std::size_t i,
                   const std::string& id, bool& removed) {
        if (i == w.size()) {
            removed = node->ids.erase(id) > 0;
        } else {
            auto it = node->children.find(w[i]);
            if (it == node->children.end()) return false;   // word not stored
            if (removeRec(it->second.get(), w, i + 1, id, removed)) {
                node->children.erase(it);   // unique_ptr deletes the child node
                --nodeCount;
            }
        }
        // Prune only if: something was removed, this is not the root, and no
        // other word passes through or ends at this node.
        return removed && node != root.get() && node->ids.empty() && node->children.empty();
    }

    void printRec(std::ostream& os, const TrieNode* node, const std::string& indent, char ch) const {
        if (node == root.get()) os << "(root)\n";
        else {
            os << indent << "'" << (ch == ' ' ? '_' : ch) << "'";
            if (node->isTerminal()) {
                os << "  * [";
                bool first = true;
                for (const auto& id : node->ids) { os << (first ? "" : ", ") << id; first = false; }
                os << "]";
            }
            os << "\n";
        }
        for (const auto& kv : node->children)
            printRec(os, kv.second.get(), indent + "  ", kv.first);
    }
};

// ---------------------------------------------------------------------------
// Report records (the Trie stores only names -> IDs; details live here)
// ---------------------------------------------------------------------------

struct Report {
    std::string id, name, type, category, location, date, status;
};

class LostAndFound {
public:
    void addDemoData() {
        const char* demo[][5] = {
            {"pen", "lost", "Stationery", "Main Library", "2026-12-18"},
            {"pen", "found", "Stationery", "Computer Lab 3", "2026-12-19"},
            {"pencil", "found", "Stationery", "Classroom B-204", "2026-12-19"},
            {"pendant", "lost", "Accessories", "Sports Ground", "2026-12-17"},
            {"phone", "lost", "Electronics", "Cafeteria", "2026-12-20"},
            {"charger", "found", "Electronics", "Computer Lab 1", "2026-12-20"},
            {"wallet", "lost", "Personal", "Main Library", "2026-12-21"},
            {"watch", "found", "Accessories", "Sports Ground", "2026-12-16"},
            {"water bottle", "found", "Personal", "Classroom A-110", "2026-12-21"},
            {"keys", "lost", "Personal", "Parking Gate 2", "2026-12-22"},
            {"headphones", "found", "Electronics", "Cafeteria", "2026-12-22"},
            {"id card", "lost", "Documents", "Admin Block", "2026-12-23"},
        };
        for (const auto& d : demo) add(d[0], d[1], d[2], d[3], d[4]);
    }

    std::string add(const std::string& name, const std::string& type, const std::string& category,
                    const std::string& location, const std::string& date) {
        std::ostringstream id;
        id << "CT-" << std::setw(3) << std::setfill('0') << ++seq;
        Report r{id.str(), normalize(name), type, category, location, date, "active"};
        records[r.id] = r;
        trie.insert(r.name, r.id);
        return r.id;
    }

    // Mark returned: record kept for history, ID removed from the Trie.
    int markReturned(const std::string& id) {
        auto it = records.find(id);
        if (it == records.end() || it->second.status != "active") return -1;
        it->second.status = "returned";
        return trie.remove(it->second.name, id);
    }

    int erase(const std::string& id) {
        auto it = records.find(id);
        if (it == records.end()) return -1;
        int freed = it->second.status == "active" ? trie.remove(it->second.name, id) : 0;
        records.erase(it);
        return freed;
    }

    void showMatches(const std::vector<Match>& matches) const {
        if (matches.empty()) { std::cout << "  No matching items.\n"; return; }
        for (const auto& m : matches)
            for (const auto& id : m.ids) {
                const Report& r = records.at(id);
                std::cout << "  " << std::left << std::setw(8) << r.id << std::setw(15) << r.name
                          << std::setw(7) << r.type << std::setw(13) << r.category
                          << std::setw(17) << r.location << r.date << "\n";
            }
    }

    void listAll() const {
        std::cout << "  " << std::left << std::setw(8) << "ID" << std::setw(15) << "Item" << std::setw(7) << "Type"
                  << std::setw(13) << "Category" << std::setw(17) << "Location" << std::setw(12) << "Date" << "Status\n";
        for (const auto& kv : records) {
            const Report& r = kv.second;
            std::cout << "  " << std::setw(8) << r.id << std::setw(15) << r.name << std::setw(7) << r.type
                      << std::setw(13) << r.category << std::setw(17) << r.location << std::setw(12) << r.date
                      << r.status << "\n";
        }
    }

    Trie trie;
    std::map<std::string, Report> records;

private:
    int seq = 0;
};

// ---------------------------------------------------------------------------
// Self-test (mirrors tests/trie.test.js)
// ---------------------------------------------------------------------------

static int failures = 0;
static void check(bool ok, const std::string& name) {
    std::cout << (ok ? "  PASS  " : "  FAIL  ") << name << "\n";
    if (!ok) ++failures;
}
static std::string words(const std::vector<Match>& v) {
    std::string s;
    for (const auto& m : v) s += (s.empty() ? "" : ",") + m.word;
    return s;
}

int selfTest() {
    std::cout << "CampusTrace C++ self-test\n";
    {
        Trie t;
        check(t.search("pen").empty() && !t.startsWith("p") && t.autocomplete("p").empty(), "empty trie");
        check(!t.insert("   ", "X") && t.nodes() == 1, "empty input rejected");
    }
    LostAndFound lf;
    lf.addDemoData();
    Trie& t = lf.trie;
    check(words(t.autocomplete("pen")) == "pen,pencil,pendant", "prefix pen -> pen, pencil, pendant");
    check(t.search("pen").size() == 2, "duplicate name: two IDs on one node");
    check(t.search("WaTeR   Bottle").size() == 1, "case-insensitive + spaces");
    check(t.search("pe").empty() && t.startsWith("pe"), "prefix is not a word");
    check(t.search("laptop").empty() && !t.startsWith("lap"), "nonexistent word");
    std::size_t nodesBefore = t.nodes();
    check(lf.markReturned("CT-001") == 0 && t.search("pen").count("CT-002") == 1, "return one pen; other pen remains");
    check(lf.markReturned("CT-002") == 0 && words(t.autocomplete("pen")) == "pencil,pendant",
          "return both pens; pencil and pendant remain; nothing pruned");
    check(t.nodes() == nodesBefore, "node count unchanged after removing pen IDs");
    check(lf.erase("CT-004") == 4 && words(t.autocomplete("pen")) == "pencil", "delete pendant prunes exactly 4 nodes");
    check(t.remove("laptop", "CT-999") == -1 && t.remove("pencil", "CT-999") == -1, "delete nonexistent report");
    for (const auto& m : t.all()) for (const auto& id : m.ids) t.remove(m.word, id);
    check(t.nodes() == 1, "removing everything prunes back to the root");
    std::cout << (failures ? "SOME TESTS FAILED\n" : "ALL TESTS PASSED\n");
    return failures ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------

static std::string ask(const std::string& prompt) {
    std::cout << prompt;
    std::string s;
    std::getline(std::cin, s);
    return s;
}

int main(int argc, char** argv) {
    if (argc > 1 && std::string(argv[1]) == "--selftest") return selfTest();

    LostAndFound lf;
    lf.addDemoData();
    std::cout << "==============================================\n"
                 " CampusTrace - Smart Lost & Found (C++17 Trie)\n"
                 " CS210 DSA, NUTECH - Submitted to Ms. Attia Shabbir\n"
                 " Team: Muhammad Ayan (F25607218), Waqar Ahmed (F25607259)\n"
                 "       Muhammad Dawood (F25607260), Haris Nawaz (F25607227)\n"
                 "==============================================\n"
                 "12 demonstration reports loaded.\n";
    while (true) {
        std::cout << "\n 1. Report lost item      2. Report found item\n"
                     " 3. Exact search          4. Prefix search / autocomplete\n"
                     " 5. Mark item returned    6. Delete a report\n"
                     " 7. List all reports      8. Show Trie structure\n"
                     " 9. Run self-test         0. Exit\n";
        std::string choice = ask("Choice: ");
        if (!std::cin) break;
        if (choice == "1" || choice == "2") {
            std::string name = ask("Item name: ");
            if (normalize(name).empty()) { std::cout << "  Name cannot be empty.\n"; continue; }
            std::string cat = ask("Category: "), loc = ask("Location: "), date = ask("Date (YYYY-MM-DD): ");
            std::string id = lf.add(name, choice == "1" ? "lost" : "found", cat, loc, date);
            std::cout << "  Saved as " << id << ". Trie now has " << lf.trie.nodes() << " nodes.\n";
        } else if (choice == "3") {
            auto ids = lf.trie.search(ask("Exact item name: "));
            if (ids.empty()) std::cout << "  Not found.\n";
            else { std::vector<Match> m{Match{"", ids}}; lf.showMatches(m); }
        } else if (choice == "4") {
            std::size_t visited = 0;
            auto res = lf.trie.autocomplete(ask("Prefix: "), &visited);
            std::cout << "  Suggestions:";
            for (const auto& m : res) std::cout << " [" << m.word << " x" << m.ids.size() << "]";
            std::cout << "\n  Nodes visited: " << visited << "\n";
            lf.showMatches(res);
        } else if (choice == "5") {
            int r = lf.markReturned(ask("Report ID (e.g. CT-001): "));
            if (r < 0) std::cout << "  No active report with that ID.\n";
            else std::cout << "  Marked returned. Trie nodes pruned: " << r << "\n";
        } else if (choice == "6") {
            int r = lf.erase(ask("Report ID to delete: "));
            if (r < 0) std::cout << "  No report with that ID.\n";
            else std::cout << "  Deleted. Trie nodes pruned: " << r << "\n";
        } else if (choice == "7") {
            lf.listAll();
        } else if (choice == "8") {
            lf.trie.print(std::cout);
            std::cout << "  Total nodes: " << lf.trie.nodes() << "  (* = end of word, with report IDs)\n";
        } else if (choice == "9") {
            selfTest();
        } else if (choice == "0") {
            break;
        } else {
            std::cout << "  Invalid choice.\n";
        }
    }
    std::cout << "Goodbye.\n";
    return 0;
}
