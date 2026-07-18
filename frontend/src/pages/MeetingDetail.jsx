import { AlertTriangle, ArrowLeft, Clock, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { meetingsApi } from "../api/meetings";
import ActionItemsList from "../components/dashboard/ActionItemsList";
import BusinessAnalystPanel from "../components/dashboard/BusinessAnalystPanel";
import ExportPanel from "../components/dashboard/ExportPanel";
import SummaryCard from "../components/dashboard/SummaryCard";
import StatusBadge from "../components/ui/StatusBadge";

const PROCESSING_POLL_MS = 4000;
const IN_PROGRESS_STATUSES = ["uploaded", "processing", "transcribed"];

function formatTimestamp(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function MeetingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const pollRef = useRef(null);

  const fetchMeeting = async () => {
    const data = await meetingsApi.get(id);
    setMeeting(data);
    setLoading(false);
    return data;
  };

  useEffect(() => {
    fetchMeeting();
    return () => clearTimeout(pollRef.current);
  }, [id]);

  useEffect(() => {
    if (meeting && IN_PROGRESS_STATUSES.includes(meeting.status)) {
      pollRef.current = setTimeout(fetchMeeting, PROCESSING_POLL_MS);
    }
    return () => clearTimeout(pollRef.current);
  }, [meeting]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await meetingsApi.retry(id);
      await fetchMeeting();
    } finally {
      setRetrying(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this meeting and its recording? This can't be undone.")) return;
    await meetingsApi.remove(id);
    navigate("/dashboard/meetings");
  };

  const handleActionItemsChange = (updatedItems) => {
    setMeeting((prev) => ({ ...prev, action_items: updatedItems }));
  };

  if (loading) {
    return <div className="glass-card h-64 animate-pulse" />;
  }

  if (!meeting) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard/meetings" className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeft size={14} /> Back to meetings
      </Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">{meeting.title}</h1>
          <div className="mt-2 flex items-center gap-3">
            <StatusBadge status={meeting.status} />
            <span className="text-xs capitalize text-text-secondary">{meeting.category.replace("_", " ")}</span>
            <span className="flex items-center gap-1 text-xs text-text-secondary">
              <Clock size={12} /> {new Date(meeting.created_at).toLocaleString()}
            </span>
          </div>
        </div>
        <button onClick={handleDelete} className="btn-ghost !px-3 !py-2 text-danger hover:!bg-danger/10">
          <Trash2 size={15} />
        </button>
      </div>

      {(meeting.status === "uploaded" || meeting.status === "processing") && (
        <div className="glass-card flex items-center gap-3 px-5 py-4 text-sm text-text-secondary">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          Transcribing your recording — this page updates automatically.
        </div>
      )}

      {meeting.status === "transcribed" && (
        <div className="glass-card flex items-center gap-3 px-5 py-4 text-sm text-text-secondary">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          Transcript ready — generating summary and action items now.
        </div>
      )}

      {meeting.status === "failed" && (
        <div className="glass-card flex items-center justify-between gap-4 border-danger/30 px-5 py-4">
          <div className="flex items-center gap-3 text-sm text-danger">
            <AlertTriangle size={16} /> Transcription failed for this recording.
          </div>
          <button onClick={handleRetry} disabled={retrying} className="btn-ghost !px-3 !py-2 text-xs">
            <RefreshCw size={13} className={retrying ? "animate-spin" : ""} /> {retrying ? "Retrying..." : "Retry"}
          </button>
        </div>
      )}

      <SummaryCard summary={meeting.summary} />
      <ActionItemsList meetingId={meeting.id} items={meeting.action_items} onChange={handleActionItemsChange} />
      <ExportPanel meetingId={meeting.id} canExport={!!meeting.summary?.executive_summary} />
      <BusinessAnalystPanel meetingId={meeting.id} canGenerate={!!meeting.transcript} />

      {meeting.transcript && (
        <div className="glass-card mt-5 divide-y divide-border-subtle">
          <div className="px-5 py-4">
            <h2 className="text-sm font-semibold text-text-primary">Transcript</h2>
          </div>
          <div className="max-h-[28rem] space-y-4 overflow-y-auto px-5 py-4">
            {meeting.transcript.segments.map((seg, i) => (
              <div key={i} className="flex gap-3 text-sm">
                <span className="w-16 shrink-0 pt-0.5 text-xs text-text-secondary">{formatTimestamp(seg.start)}</span>
                <div>
                  <span className="mr-2 font-medium text-accent-hover">{seg.speaker}</span>
                  <span className="text-text-primary">{seg.text}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
