const SECTIONS = [
  { key: "key_points", label: "Key points", dot: "bg-accent" },
  { key: "decisions", label: "Decisions", dot: "bg-success" },
  { key: "risks", label: "Risks", dot: "bg-danger" },
  { key: "open_questions", label: "Open questions", dot: "bg-warning" },
];

export default function SummaryCard({ summary }) {
  if (!summary) return null;

  const nonEmptySections = SECTIONS.filter((s) => summary[s.key]?.length > 0);

  return (
    <div className="glass-card mt-5 p-5">
      <h2 className="mb-2 text-sm font-semibold text-text-primary">Summary</h2>
      {summary.executive_summary && (
        <p className="text-sm leading-relaxed text-text-secondary">{summary.executive_summary}</p>
      )}

      {nonEmptySections.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {nonEmptySections.map((s) => (
            <div key={s.key}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">{s.label}</h3>
              <ul className="space-y-1.5">
                {summary[s.key].map((point, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-text-primary">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
