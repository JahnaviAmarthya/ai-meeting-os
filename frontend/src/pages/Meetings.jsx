import { Calendar, Clock, Search, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { meetingsApi } from "../api/meetings";
import EmptyState from "../components/ui/EmptyState";
import StatusBadge from "../components/ui/StatusBadge";

const CATEGORIES = [
  { value: "", label: "All categories" },
  { value: "standup", label: "Standup" },
  { value: "planning", label: "Planning" },
  { value: "client", label: "Client" },
  { value: "one_on_one", label: "1:1" },
  { value: "all_hands", label: "All hands" },
  { value: "other", label: "Other" },
];

function formatDuration(seconds) {
  if (!seconds) return "—";
  const m = Math.round(seconds / 60);
  return m < 1 ? "<1 min" : `${m} min`;
}

export default function Meetings() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const fetchMeetings = () => {
    setLoading(true);
    const params = {};
    if (search) params.search = search;
    if (category) params.category = category;
    meetingsApi
      .list(params)
      .then((data) => setMeetings(data.meetings))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timeout = setTimeout(fetchMeetings, 300); // debounce search
    return () => clearTimeout(timeout);
  }, [search, category]);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Meetings</h1>
        <Link to="/dashboard/upload" className="btn-accent !px-4 !py-2 text-sm">
          <Upload size={15} /> Upload meeting
        </Link>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            className="input-field pl-9"
            placeholder="Search meetings by title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-48"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="glass-card h-64 animate-pulse" />
      ) : meetings.length ? (
        <div className="glass-card divide-y divide-border-subtle overflow-hidden">
          {meetings.map((m) => (
            <Link
              key={m.id}
              to={`/dashboard/meetings/${m.id}`}
              className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-white/[0.03]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text-primary">{m.title}</p>
                <div className="mt-1.5 flex items-center gap-3 text-xs text-text-secondary">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> {new Date(m.created_at).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={12} /> {formatDuration(m.duration_seconds)}
                  </span>
                  <span className="capitalize">{m.category.replace("_", " ")}</span>
                </div>
              </div>
              <StatusBadge status={m.status} />
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title={search || category ? "No meetings match your filters" : "No meetings yet"}
          body={
            search || category
              ? "Try a different search term or category."
              : "Upload a recording to get an AI-generated transcript and summary."
          }
          action={
            !search && !category && (
              <Link to="/dashboard/upload" className="btn-accent !px-4 !py-2 text-sm">
                <Upload size={15} /> Upload your first meeting
              </Link>
            )
          }
        />
      )}
    </div>
  );
}
