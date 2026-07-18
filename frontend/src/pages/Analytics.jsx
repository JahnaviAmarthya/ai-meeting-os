import { CheckCircle2, Clock, TrendingUp, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analyticsApi } from "../api/analytics";
import EmptyState from "../components/ui/EmptyState";
import { StatCardSkeleton } from "../components/ui/Skeleton";

const CHART_COLORS = { accent: "#7C3AED", accentSoft: "rgba(124, 58, 237, 0.35)", grid: "rgba(148, 163, 184, 0.12)" };

const STAT_DEFS = [
  { key: "total_meetings", label: "Total meetings", icon: Video },
  { key: "total_hours", label: "Hours recorded", icon: Clock, suffix: "h" },
  { key: "action_item_completion_rate", label: "Action item completion", icon: CheckCircle2, suffix: "%" },
  { key: "productivity_score", label: "Productivity score", icon: TrendingUp },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-card px-3 py-2 text-xs">
      <p className="mb-1 font-medium text-text-primary">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="text-text-secondary">
          {p.name}: <span className="text-text-primary">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([analyticsApi.summary(), analyticsApi.trend(), analyticsApi.topics()])
      .then(([s, t, top]) => {
        setSummary(s);
        setTrend(t);
        setTopics(top);
      })
      .finally(() => setLoading(false));
  }, []);

  const hasData = summary && summary.total_meetings > 0;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-text-primary">Analytics</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading
          ? STAT_DEFS.map((s) => <StatCardSkeleton key={s.key} />)
          : STAT_DEFS.map(({ key, label, icon: Icon, suffix }) => (
              <div key={key} className="glass-card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-text-secondary">{label}</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent-hover">
                    <Icon size={14} />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold text-text-primary">
                  {summary?.[key] ?? 0}
                  {suffix || ""}
                </div>
              </div>
            ))}
      </div>

      {!loading && !hasData ? (
        <div className="mt-8">
          <EmptyState
            icon={TrendingUp}
            title="No analytics yet"
            body="Upload and process a few meetings to see trends, topics, and productivity scores here."
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 text-sm font-semibold text-text-primary">Meeting activity</h2>
            {loading ? (
              <div className="h-56 animate-pulse rounded-xl bg-white/[0.04]" />
            ) : trend.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="meetings" name="Meetings" stroke={CHART_COLORS.accent} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-text-secondary">Not enough data yet.</p>
            )}
          </div>

          <div className="glass-card p-5">
            <h2 className="mb-4 text-sm font-semibold text-text-primary">Most discussed topics</h2>
            {loading ? (
              <div className="h-56 animate-pulse rounded-xl bg-white/[0.04]" />
            ) : topics.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topics} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis dataKey="topic" type="category" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Mentions" fill={CHART_COLORS.accentSoft} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-text-secondary">
                Topics appear once meetings finish AI summarization.
              </p>
            )}
          </div>
        </div>
      )}

      <p className="mt-6 text-xs text-text-secondary">
        "Most discussed topics" is a simple word-frequency count over AI-extracted key points and
        decisions — not semantic topic modeling.
      </p>
    </div>
  );
}
