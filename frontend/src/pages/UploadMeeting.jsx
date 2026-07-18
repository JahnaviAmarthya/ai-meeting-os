import { AlertCircle, FileAudio, Upload as UploadIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { meetingsApi } from "../api/meetings";

const CATEGORIES = [
  { value: "standup", label: "Standup" },
  { value: "planning", label: "Planning" },
  { value: "client", label: "Client" },
  { value: "one_on_one", label: "1:1" },
  { value: "all_hands", label: "All hands" },
  { value: "other", label: "Other" },
];

export default function UploadMeeting() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("other");
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = useCallback(
    (f) => {
      if (!f) return;
      setFile(f);
      if (!title) setTitle(f.name.replace(/\.[^/.]+$/, ""));
    },
    [title]
  );

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) return;
    setError("");
    setUploading(true);
    try {
      const meeting = await meetingsApi.upload(file, { title, category }, setProgress);
      navigate(`/dashboard/meetings/${meeting.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Upload failed. Please try again.");
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-text-primary">Upload a meeting</h1>

      <form onSubmit={handleSubmit} className="glass-card space-y-5 p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragActive ? "border-accent bg-accent-soft" : "border-border-subtle"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
            {file ? <FileAudio size={22} /> : <UploadIcon size={22} />}
          </div>
          {file ? (
            <div>
              <p className="text-sm font-medium text-text-primary">{file.name}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-text-primary">Drag and drop an audio or video file</p>
              <p className="mt-1 text-xs text-text-secondary">MP3, WAV, M4A, MP4, MOV, and more — up to 500MB</p>
            </div>
          )}
          <label className="btn-ghost mt-1 cursor-pointer !px-4 !py-2 text-xs">
            {file ? "Choose a different file" : "Browse files"}
            <input
              type="file"
              className="hidden"
              accept=".mp3,.wav,.m4a,.aac,.flac,.ogg,.mp4,.mov,.mkv,.webm,.avi"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Title</label>
          <input
            className="input-field"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Q3 Sprint Planning"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Category</label>
          <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}

        {uploading && (
          <div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full bg-accent-gradient transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-text-secondary">
              {progress < 100 ? `Uploading... ${progress}%` : "Processing will continue in the background."}
            </p>
          </div>
        )}

        <button type="submit" disabled={!file || !title.trim() || uploading} className="btn-accent w-full disabled:opacity-50">
          {uploading ? "Uploading..." : "Upload and transcribe"}
        </button>
      </form>
    </div>
  );
}
