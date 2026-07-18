import {
  AlertCircle,
  Copy,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { liveRoomsApi } from "../api/liveRooms";
import { meetingsApi } from "../api/meetings";
import VideoTile from "../components/dashboard/VideoTile";
import { useWebRTCRoom } from "../hooks/useWebRTCRoom";

const CATEGORIES = [
  { value: "standup", label: "Standup" },
  { value: "planning", label: "Planning" },
  { value: "client", label: "Client" },
  { value: "one_on_one", label: "1:1" },
  { value: "all_hands", label: "All hands" },
  { value: "other", label: "Other" },
];

function formatDuration(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Live video calling. Two phases:
 *   1. Lobby — create a new room or join an existing one via room id/link.
 *   2. Call room — WebRTC video grid + call controls. Recording the call's
 *      mixed audio and uploading it goes through the SAME `/meetings/upload`
 *      endpoint and pipeline as a manual upload — nothing about transcription,
 *      summaries, action items, or Copilot indexing is touched by this feature.
 */
export default function LiveMeeting() {
  const { roomId: routeRoomId } = useParams();
  const navigate = useNavigate();
  const now = useClock();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("standup");
  const [joinRoomId, setJoinRoomId] = useState("");
  const [mode, setMode] = useState(routeRoomId ? "join" : "lobby"); // lobby | join | call
  const [creating, setCreating] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const [duration, setDuration] = useState(0);
  const durationRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  const {
    connectionState,
    localStream,
    participants,
    micEnabled,
    cameraEnabled,
    error,
    isRecording,
    joinRoom,
    leaveRoom,
    toggleMic,
    toggleCamera,
    startCallRecording,
    stopCallRecording,
  } = useWebRTCRoom();

  const activeRoomId = routeRoomId;

  useEffect(() => {
    if (mode === "call" && activeRoomId) {
      joinRoom(activeRoomId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeRoomId]);

  useEffect(() => {
    if (connectionState === "connected") {
      startCallRecording();
      durationRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => clearInterval(durationRef.current);
  }, [connectionState, startCallRecording]);

  const handleCreateAndStart = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const { room_id } = await liveRoomsApi.createRoom();
      setMode("call");
      navigate(`/dashboard/live-meeting/${room_id}`, {
        replace: true,
        state: { title: title.trim(), category },
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinExisting = (e) => {
    e.preventDefault();
    if (!joinRoomId.trim()) return;
    setMode("call");
    navigate(`/dashboard/live-meeting/${joinRoomId.trim()}`, {
      state: { title: title.trim() || "Live Meeting", category },
    });
  };

  const copyInviteLink = async () => {
    const link = `${window.location.origin}/dashboard/live-meeting/${activeRoomId}`;
    await navigator.clipboard.writeText(link);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleEndCall = async () => {
    clearInterval(durationRef.current);
    const blob = await stopCallRecording();
    leaveRoom();

    if (!blob || blob.size === 0) {
      navigate("/dashboard/meetings");
      return;
    }

    const meetingTitle = navigatorStateTitle();
    const meetingCategory = navigatorStateCategory();
    const file = new File([blob], `${meetingTitle.replace(/\s+/g, "_")}.webm`, { type: "audio/webm" });

    setUploading(true);
    setUploadError("");
    try {
      // Same upload call the manual Upload page and the solo Live Meeting recorder use —
      // the recorded call audio flows into the existing, untouched transcription pipeline.
      const meeting = await meetingsApi.upload(file, { title: meetingTitle, category: meetingCategory }, setUploadProgress);
      navigate(`/dashboard/meetings/${meeting.id}`);
    } catch (err) {
      setUploadError(err.response?.data?.detail || "Upload failed. Please try again from the Meetings page.");
      setUploading(false);
    }
  };

  // history.state carries {title, category} across the lobby -> call navigation.
  function navigatorStateTitle() {
    return window.history.state?.usr?.title || title.trim() || "Live Meeting";
  }
  function navigatorStateCategory() {
    return window.history.state?.usr?.category || category;
  }

  const participantList = Object.entries(participants);
  const gridCount = participantList.length + 1;
  const gridCols = gridCount <= 1 ? "grid-cols-1" : gridCount <= 4 ? "grid-cols-2" : "grid-cols-3";

  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  const dateStr = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // --- Lobby: create or join ---
  if (mode !== "call") {
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-10 text-center">
          <div className="font-mono text-6xl font-bold tracking-tight text-text-primary">{timeStr}</div>
          <p className="mt-2 text-sm text-text-secondary">{dateStr}</p>
        </div>

        <div className="glass-card p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-hover">
              <Video size={22} />
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">Start or join a live meeting</p>
              <p className="text-xs text-text-secondary">Video calls right in your browser — no plugin needed.</p>
            </div>
          </div>

          {mode !== "join" ? (
            <form onSubmit={handleCreateAndStart} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">Meeting title</label>
                <input
                  className="input-field"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Sync"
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
              <button type="submit" disabled={!title.trim() || creating} className="btn-accent w-full disabled:opacity-50">
                {creating ? <Loader2 size={15} className="animate-spin" /> : <Video size={15} />}
                Start Meeting
              </button>
              <button type="button" onClick={() => setMode("join")} className="btn-ghost w-full">
                Join an existing meeting
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinExisting} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">Meeting link or ID</label>
                <input
                  className="input-field"
                  required
                  autoFocus
                  value={joinRoomId}
                  onChange={(e) => setJoinRoomId(e.target.value.split("/").pop())}
                  placeholder="Paste the invite link or room ID"
                />
              </div>
              <button type="submit" disabled={!joinRoomId.trim()} className="btn-accent w-full disabled:opacity-50">
                <Video size={15} /> Join Meeting
              </button>
              <button type="button" onClick={() => setMode("lobby")} className="btn-ghost w-full">
                Back
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- Call room ---
  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">{navigatorStateTitle()}</h1>
          <p className="text-xs text-text-secondary">
            {connectionState === "connecting" && "Connecting..."}
            {connectionState === "connected" && `${formatDuration(duration)} · ${gridCount} in call`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isRecording && (
            <span className="flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-medium text-danger">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" /> Recording
            </span>
          )}
          <button onClick={copyInviteLink} className="btn-ghost !px-3 !py-1.5 text-xs">
            <Copy size={12} /> {linkCopied ? "Copied!" : "Copy invite link"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {uploadError && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /> {uploadError}
        </div>
      )}

      {uploading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <Loader2 size={24} className="animate-spin text-accent-hover" />
          <p className="text-sm text-text-secondary">Uploading recording and starting transcription...</p>
          <div className="h-1.5 w-64 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full bg-accent-gradient transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      ) : (
        <>
          <div className={`grid flex-1 content-start gap-3 overflow-y-auto ${gridCols}`}>
            <VideoTile stream={localStream} name="You" isLocal micEnabled={micEnabled} cameraEnabled={cameraEnabled} />
            {participantList.map(([peerId, p]) => (
              <VideoTile key={peerId} stream={p.stream} name={p.name} />
            ))}
            {participantList.length === 0 && connectionState === "connected" && (
              <div className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-border-subtle text-center">
                <div>
                  <Users size={20} className="mx-auto mb-2 text-text-secondary" />
                  <p className="text-xs text-text-secondary">Waiting for others to join...</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center gap-3 border-t border-border-subtle pt-4">
            <button
              onClick={toggleMic}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                micEnabled ? "bg-white/[0.06] text-text-primary hover:bg-white/[0.1]" : "bg-danger text-white"
              }`}
            >
              {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
            </button>
            <button
              onClick={toggleCamera}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                cameraEnabled ? "bg-white/[0.06] text-text-primary hover:bg-white/[0.1]" : "bg-danger text-white"
              }`}
            >
              {cameraEnabled ? <Video size={18} /> : <VideoOff size={18} />}
            </button>
            <button
              onClick={handleEndCall}
              className="flex h-11 items-center gap-2 rounded-full bg-danger px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              <PhoneOff size={16} /> End & Transcribe
            </button>
          </div>
        </>
      )}
    </div>
  );
}
