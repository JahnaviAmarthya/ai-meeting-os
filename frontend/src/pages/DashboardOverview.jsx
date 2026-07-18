import { Calendar, Clock, ListChecks, Mic, TrendingUp, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import EmptyState from "../components/ui/EmptyState";
import { StatCardSkeleton } from "../components/ui/Skeleton";
import StatusBadge from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";

const STAT_DEFS = [
  { key: "total_meetings", label: "Total meetings", icon: Calendar, fallback: 0 },
  { key: "total_hours", label: "Hours recorded", icon: Clock, fallback: 0 },
  { key: "action_item_completion_rate", label: "Action item completion", icon: ListChecks, suffix: "%", fallback: 0 },
  { key: "productivity_score", label: "Productivity score", icon: TrendingUp, fallback: "—" },
];

export default function DashboardOverview() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [meetings, setMeetings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get("/analytics/summary"), api.get("/meetings")])
      .then(([statsRes, meetingsRes]) => {
        setStats(statsRes.data);
        setMeetings(meetingsRes.data.meetings || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const firstName = user?.full_name?.split(" ")[0];

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            {firstName ? `Welcome back, ${firstName}` : "Overview"}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">Here's what's happening across your meetings.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/live-meeting" className="btn-accent !px-4 !py-2 text-sm">
            <Mic size={15} /> Start Meeting
          </Link>
          <Link to="/dashboard/upload" className="btn-ghost !px-4 !py-2 text-sm">
            <Upload size={15} /> Upload meeting
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading
          ? STAT_DEFS.map((s) => <StatCardSkeleton key={s.key} />)
          : STAT_DEFS.map(({ key, label, icon: Icon, suffix, fallback }) => (
              <div key={key} className="glass-card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-text-secondary">{label}</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent-hover">
                    <Icon size={14} />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold text-text-primary">
                  {stats?.[key] ?? fallback}
                  {suffix && (stats?.[key] ?? null) !== null ? suffix : ""}
                </div>
              </div>
            ))}
      </div>

      <div className="mt-8">
        <h2 className="mb-4 text-sm font-semibold text-text-primary">Recent meetings</h2>
        {loading ? (
          <div className="glass-card h-40 animate-pulse" />
        ) : meetings?.length ? (
          <div className="glass-card divide-y divide-border-subtle">
            {meetings.map((m) => (
              <Link
                key={m.id}
                to={`/dashboard/meetings/${m.id}`}
                className="flex items-center justify-between px-5 py-4 text-sm text-text-primary transition-colors hover:bg-white/[0.03]"
              >
                {m.title}
                <StatusBadge status={m.status} />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Calendar}
            title="No meetings yet"
            body="Upload your first recording and the AI copilot, summaries, and action items will appear here automatically."
            action={
              <Link to="/dashboard/upload" className="btn-accent !px-4 !py-2 text-sm">
                <Upload size={15} /> Upload your first meeting
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}
