import { useCallback, useEffect, useRef, useState } from "react";

const CANDIDATE_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];

function pickSupportedMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  return CANDIDATE_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) || "";
}

/**
 * Wraps navigator.mediaDevices.getUserMedia + MediaRecorder for a simple
 * start/pause/resume/stop recording flow. Does not touch uploads or the
 * transcription pipeline — stopRecording() just resolves with a Blob;
 * what the caller does with that Blob (e.g. upload it) is up to them.
 */
export function useMediaRecorder() {
  const [status, setStatus] = useState("idle"); // idle | requesting | recording | paused | stopped | error
  const [duration, setDuration] = useState(0); // seconds
  const [error, setError] = useState(null);

  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const mimeTypeRef = useRef("");
  const intervalRef = useRef(null);
  const stopResolverRef = useRef(null);

  const clearTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const startTimer = () => {
    clearTimer();
    intervalRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  };

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const startRecording = useCallback(async () => {
    setError(null);
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      mimeTypeRef.current = mimeType || "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current || "audio/webm" });
        releaseStream();
        stopResolverRef.current?.(blob);
        stopResolverRef.current = null;
      };
      recorder.onerror = (e) => {
        setError(e.error?.message || "Recording failed.");
        setStatus("error");
      };

      recorderRef.current = recorder;
      recorder.start(1000); // collect a chunk every second
      setDuration(0);
      startTimer();
      setStatus("recording");
    } catch (err) {
      setError(
        err.name === "NotAllowedError"
          ? "Microphone access was denied. Please allow microphone access and try again."
          : err.message || "Could not access the microphone."
      );
      setStatus("error");
    }
  }, []);

  const pauseRecording = useCallback(() => {
    if (recorderRef.current?.state !== "recording") return;
    recorderRef.current.pause();
    clearTimer();
    setStatus("paused");
  }, []);

  const resumeRecording = useCallback(() => {
    if (recorderRef.current?.state !== "paused") return;
    recorderRef.current.resume();
    startTimer();
    setStatus("recording");
  }, []);

  /** Resolves with the final audio Blob once the recorder has fully flushed. */
  const stopRecording = useCallback(() => {
    return new Promise((resolve) => {
      if (!recorderRef.current || recorderRef.current.state === "inactive") {
        resolve(null);
        return;
      }
      stopResolverRef.current = resolve;
      clearTimer();
      setStatus("stopped");
      recorderRef.current.stop();
    });
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    releaseStream();
    recorderRef.current = null;
    chunksRef.current = [];
    setDuration(0);
    setStatus("idle");
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      releaseStream();
    };
  }, []);

  return { status, duration, error, startRecording, pauseRecording, resumeRecording, stopRecording, reset };
}
