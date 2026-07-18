const STATUS_STYLES = {
  uploaded: "bg-white/[0.06] text-text-secondary",
  processing: "bg-warning/10 text-warning",
  transcribed: "bg-success/10 text-success",
  summarized: "bg-accent-soft text-accent-hover",
  failed: "bg-danger/10 text-danger",
};

const STATUS_LABELS = {
  uploaded: "Uploaded",
  processing: "Processing",
  transcribed: "Transcribed",
  summarized: "Summarized",
  failed: "Failed",
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
        STATUS_STYLES[status] || STATUS_STYLES.uploaded
      }`}
    >
      {status === "processing" && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-warning" />
      )}
      {STATUS_LABELS[status] || status}
    </span>
  );
}
