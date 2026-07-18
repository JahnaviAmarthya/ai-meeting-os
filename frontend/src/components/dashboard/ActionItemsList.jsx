import { Check } from "lucide-react";
import { useState } from "react";
import { meetingsApi } from "../../api/meetings";

const PRIORITY_STYLES = {
  low: "bg-white/[0.06] text-text-secondary",
  medium: "bg-warning/10 text-warning",
  high: "bg-danger/10 text-danger",
};

export default function ActionItemsList({ meetingId, items, onChange }) {
  const [updating, setUpdating] = useState(null);

  const toggleDone = async (item) => {
    setUpdating(item.id);
    const nextStatus = item.status === "done" ? "open" : "done";
    try {
      const updated = await meetingsApi.updateActionItem(meetingId, item.id, { status: nextStatus });
      onChange(items.map((i) => (i.id === item.id ? updated : i)));
    } finally {
      setUpdating(null);
    }
  };

  if (!items.length) return null;

  return (
    <div className="glass-card mt-5 divide-y divide-border-subtle">
      <div className="px-5 py-4">
        <h2 className="text-sm font-semibold text-text-primary">Action items</h2>
      </div>
      {items.map((item) => (
        <div key={item.id} className="flex items-center gap-3 px-5 py-3.5">
          <button
            onClick={() => toggleDone(item)}
            disabled={updating === item.id}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
              item.status === "done"
                ? "border-success bg-success text-white"
                : "border-border-subtle text-transparent hover:border-accent"
            }`}
          >
            <Check size={12} strokeWidth={3} />
          </button>
          <div className="min-w-0 flex-1">
            <p className={`text-sm ${item.status === "done" ? "text-text-secondary line-through" : "text-text-primary"}`}>
              {item.task}
            </p>
            <div className="mt-1 flex items-center gap-2 text-xs text-text-secondary">
              {item.owner_name_raw && <span>{item.owner_name_raw}</span>}
              {item.due_date && <span>Due {item.due_date}</span>}
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${PRIORITY_STYLES[item.priority]}`}>
            {item.priority}
          </span>
        </div>
      ))}
    </div>
  );
}
