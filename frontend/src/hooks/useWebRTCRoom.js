import { useCallback, useEffect, useRef, useState } from "react";
import { liveRoomsApi } from "../api/liveRooms";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
// NOTE: STUN only, no TURN server configured. STUN is enough for most home/office
// networks, but peers behind symmetric NATs or restrictive corporate firewalls may
// fail to connect directly. A production deployment needs a TURN server (e.g. coturn)
// added to ICE_SERVERS as a relay fallback.

/**
 * Mesh-topology WebRTC room: every participant holds a direct RTCPeerConnection
 * to every other participant. This is simple and works well for small groups
 * (roughly up to 4 people) but each additional participant multiplies the
 * upload bandwidth every browser needs — it does not scale to large calls.
 * A real multi-party product at scale needs an SFU (e.g. LiveKit, mediasoup)
 * so each client uploads once and the server fans out to everyone else.
 */
export function useWebRTCRoom() {
  const [connectionState, setConnectionState] = useState("idle"); // idle | connecting | connected | error | closed
  const [localStream, setLocalStream] = useState(null);
  const [participants, setParticipants] = useState({}); // peerId -> { name, stream }
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [error, setError] = useState(null);
  const [isRecording, setIsRecording] = useState(false);

  const wsRef = useRef(null);
  const pcsRef = useRef({}); // peerId -> RTCPeerConnection
  const localStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const mixDestRef = useRef(null);
  const mixedTrackSourcesRef = useRef(new Set()); // stream ids already wired into the mix graph
  const recorderRef = useRef(null);
  const recordedChunksRef = useRef([]);

  const connectStreamToMixer = useCallback((stream) => {
    if (!stream || !audioCtxRef.current || !mixDestRef.current) return;
    if (mixedTrackSourcesRef.current.has(stream.id)) return;
    if (stream.getAudioTracks().length === 0) return;
    try {
      const source = audioCtxRef.current.createMediaStreamSource(stream);
      source.connect(mixDestRef.current);
      mixedTrackSourcesRef.current.add(stream.id);
    } catch {
      // Some browsers throw if the stream has no live audio track yet; harmless to skip.
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerId, ws) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => pc.addTrack(track, localStreamRef.current));
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          ws.send(JSON.stringify({ type: "ice-candidate", to: peerId, candidate: event.candidate }));
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        connectStreamToMixer(remoteStream);
        setParticipants((prev) => ({
          ...prev,
          [peerId]: { ...(prev[peerId] || {}), stream: remoteStream },
        }));
      };

      pcsRef.current[peerId] = pc;
      return pc;
    },
    [connectStreamToMixer]
  );

  const joinRoom = useCallback(
    async (roomId) => {
      setError(null);
      setConnectionState("connecting");

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      } catch (err) {
        setError(
          err.name === "NotAllowedError"
            ? "Camera/microphone access was denied. Please allow access and try again."
            : err.message || "Could not access camera/microphone."
        );
        setConnectionState("error");
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      // Set up the audio mixing graph immediately so it's ready to record from
      // the moment the call starts, independent of whether recording is active yet.
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
      mixDestRef.current = audioCtxRef.current.createMediaStreamDestination();
      connectStreamToMixer(stream);

      const ws = new WebSocket(liveRoomsApi.socketUrl(roomId));
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        const message = JSON.parse(event.data);

        switch (message.type) {
          case "welcome": {
            for (const peer of message.peers) {
              setParticipants((prev) => ({ ...prev, [peer.peer_id]: { name: peer.name, stream: null } }));
              const pc = createPeerConnection(peer.peer_id, ws);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              ws.send(JSON.stringify({ type: "offer", to: peer.peer_id, sdp: offer }));
            }
            setConnectionState("connected");
            break;
          }
          case "peer-joined": {
            setParticipants((prev) => ({ ...prev, [message.peer_id]: { name: message.name, stream: null } }));
            break;
          }
          case "offer": {
            const pc = pcsRef.current[message.from] || createPeerConnection(message.from, ws);
            await pc.setRemoteDescription(new RTCSessionDescription(message.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: "answer", to: message.from, sdp: answer }));
            break;
          }
          case "answer": {
            const pc = pcsRef.current[message.from];
            if (pc) await pc.setRemoteDescription(new RTCSessionDescription(message.sdp));
            break;
          }
          case "ice-candidate": {
            const pc = pcsRef.current[message.from];
            if (pc && message.candidate) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(message.candidate));
              } catch {
                // Benign if a candidate arrives after the connection already closed.
              }
            }
            break;
          }
          case "peer-left": {
            const pc = pcsRef.current[message.peer_id];
            if (pc) {
              pc.close();
              delete pcsRef.current[message.peer_id];
            }
            setParticipants((prev) => {
              const next = { ...prev };
              delete next[message.peer_id];
              return next;
            });
            break;
          }
          default:
            break;
        }
      };

      ws.onerror = () => {
        setError("Lost connection to the signaling server.");
        setConnectionState("error");
      };

      ws.onclose = () => {
        setConnectionState((prev) => (prev === "error" ? prev : "closed"));
      };
    },
    [createPeerConnection, connectStreamToMixer]
  );

  const toggleMic = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicEnabled(track.enabled);
  }, []);

  const toggleCamera = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCameraEnabled(track.enabled);
  }, []);

  /** Starts recording the mixed audio (local mic + every remote participant) for
   * upload into the existing transcription pipeline. Video is not recorded —
   * only audio, matching what the rest of this app processes. */
  const startCallRecording = useCallback(() => {
    if (!mixDestRef.current || recorderRef.current) return;
    recordedChunksRef.current = [];
    const recorder = new MediaRecorder(mixDestRef.current.stream);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.start(1000);
    recorderRef.current = recorder;
    setIsRecording(true);
  }, []);

  const stopCallRecording = useCallback(() => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder) {
        resolve(null);
        return;
      }
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: "audio/webm" });
        recorderRef.current = null;
        setIsRecording(false);
        resolve(blob);
      };
      recorder.stop();
    });
  }, []);

  const leaveRoom = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;

    Object.values(pcsRef.current).forEach((pc) => pc.close());
    pcsRef.current = {};

    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);

    if (recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current = null;
    }
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    mixDestRef.current = null;
    mixedTrackSourcesRef.current = new Set();

    setParticipants({});
    setConnectionState("closed");
    setIsRecording(false);
  }, []);

  useEffect(() => {
    return () => leaveRoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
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
  };
}
