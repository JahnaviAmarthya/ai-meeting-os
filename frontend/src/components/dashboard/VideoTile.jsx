import { MicOff, VideoOff } from "lucide-react";
import { useEffect, useRef } from "react";

export default function VideoTile({ stream, name, muted = false, isLocal = false, micEnabled = true, cameraEnabled = true }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream || null;
  }, [stream]);

  const hasVideo = stream?.getVideoTracks().some((t) => t.enabled) && cameraEnabled;
  const initial = (name || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl border border-border-subtle bg-bg-secondary">
      {stream && hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted || isLocal}
          className={`h-full w-full object-cover ${isLocal ? "-scale-x-100" : ""}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-bg-secondary">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-gradient text-xl font-semibold text-white">
            {initial}
          </div>
        </div>
      )}

      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-lg bg-black/50 px-2.5 py-1 backdrop-blur-sm">
        {!micEnabled && <MicOff size={12} className="text-danger" />}
        {stream && !hasVideo && <VideoOff size={12} className="text-text-secondary" />}
        <span className="text-xs font-medium text-white">
          {name || "Waiting..."} {isLocal && "(You)"}
        </span>
      </div>
    </div>
  );
}
