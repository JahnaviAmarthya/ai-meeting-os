import { Search as SearchIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { searchApi } from "../api/search";
import EmptyState from "../components/ui/EmptyState";

const CATEGORIES = [
  { value: "", label: "All categories" },
  { value: "standup", label: "Standup" },
  { value: "planning", label: "Planning" },
  { value: "client", label: "Client" },
  { value: "one_on_one", label: "1:1" },
  { value: "all_hands", label: "All hands" },
  { value: "other", label: "Other" },
];

export default function MemorySearch() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const data = await searchApi.search(query, category);
      setResults(data.results);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-2xl font-bold tracking-tight text-text-primary">Memory search</h1>
      <p className="mb-6 text-sm text-text-secondary">
        Semantic search across everything discussed in your meetings — not just keyword matching.
      </p>

      <form onSubmit={runSearch} className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            className="input-field pl-9"
            placeholder="e.g. What was decided about the deployment timeline?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input-field sm:w-44" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!query.trim() || loading} className="btn-accent sm:w-auto disabled:opacity-50">
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {loading && <div className="glass-card h-48 animate-pulse" />}

      {!loading && results !== null && (
        results.length ? (
          <div className="space-y-3">
            {results.map((r, i) => (
              <Link
                key={i}
                to={`/dashboard/meetings/${r.meeting_id}`}
                className="glass-card block p-4 transition-colors hover:bg-white/[0.03]"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-medium text-text-primary">{r.meeting_title}</span>
                  <span className="text-[11px] capitalize text-text-secondary">{r.category.replace("_", " ")}</span>
                </div>
                <p className="text-sm leading-relaxed text-text-secondary">{r.excerpt}</p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={SearchIcon}
            title="No matches found"
            body="Try rephrasing your question, or check back once more meetings have finished processing."
          />
        )
      )}
    </div>
  );
}
