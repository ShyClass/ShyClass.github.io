import { useCallback, useEffect, useRef, useState } from "react";
import { rmsToRelativeLevel } from "../audio/noiseState";
import type { AudioInputDevice } from "../types";

export type MonitorStatus = "stopped" | "starting" | "active" | "paused" | "error";

interface UseNoiseMonitoringOptions {
  onLevel: (level: number, deltaSeconds: number) => void;
}

export function useNoiseMonitoring({ onLevel }: UseNoiseMonitoringOptions) {
  const [status, setStatus] = useState<MonitorStatus>("stopped");
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const statusRef = useRef<MonitorStatus>("stopped");
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const frameRef = useRef<number | null>(null);
  const onLevelRef = useRef(onLevel);
  const lastFrameRef = useRef(0);
  const lastUiUpdateRef = useRef(0);
  const smoothedLevelRef = useRef(0);

  useEffect(() => { onLevelRef.current = onLevel; }, [onLevel]);
  const changeStatus = useCallback((next: MonitorStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const inputs = await navigator.mediaDevices.enumerateDevices();
      setDevices(inputs
        .filter((device) => device.kind === "audioinput")
        .map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Microphone ${index + 1}` })));
    } catch {
      setDevices([]);
    }
  }, []);

  const teardown = useCallback((stopTracks = true) => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream && stopTracks) {
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    }
    const context = contextRef.current;
    contextRef.current = null;
    analyserRef.current = null;
    if (context && context.state !== "closed") void context.close();
  }, []);

  const fail = useCallback((message: string) => {
    teardown();
    changeStatus("error");
    setError(message);
  }, [changeStatus, teardown]);

  const runFrame = useCallback((timestamp: number) => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const values = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(values);
    let squares = 0;
    for (const sample of values) squares += sample * sample;
    const rms = Math.sqrt(squares / values.length);
    const level = rmsToRelativeLevel(rms);
    const previous = smoothedLevelRef.current;
    smoothedLevelRef.current = previous + (level - previous) * 0.17;
    const delta = lastFrameRef.current === 0 ? 0 : Math.min((timestamp - lastFrameRef.current) / 1000, 0.25);
    lastFrameRef.current = timestamp;
    onLevelRef.current(smoothedLevelRef.current, delta);
    if (timestamp - lastUiUpdateRef.current > 100) {
      setVolume(smoothedLevelRef.current);
      lastUiUpdateRef.current = timestamp;
    }
    frameRef.current = requestAnimationFrame(runFrame);
  }, []);

  const start = useCallback(async (deviceId = ""): Promise<boolean> => {
    if (statusRef.current === "active") return true;
    if (statusRef.current === "starting") return false;
    if (!navigator.mediaDevices?.getUserMedia) {
      changeStatus("error");
      setError("Microphone access requires a supported browser and HTTPS or localhost.");
      return false;
    }

    changeStatus("starting");
    setError(null);
    try {
      const audio: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      };
      const stream = await navigator.mediaDevices.getUserMedia({ audio });
      streamRef.current = stream;
      const AudioContextConstructor = window.AudioContext;
      if (!AudioContextConstructor) throw new Error("This browser does not support Web Audio.");
      const context = new AudioContextConstructor();
      contextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      context.createMediaStreamSource(stream).connect(analyser);
      analyserRef.current = analyser;

      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error("The selected microphone did not provide an audio track.");
      track.onended = () => {
        if (streamRef.current === stream) fail("The microphone disconnected. Reconnect it and start monitoring again.");
      };

      await context.resume();
      smoothedLevelRef.current = 0;
      lastFrameRef.current = 0;
      lastUiUpdateRef.current = 0;
      setVolume(0);
      changeStatus("active");
      await refreshDevices();
      frameRef.current = requestAnimationFrame(runFrame);
      return true;
    } catch (reason) {
      const error = reason instanceof Error ? reason : new Error("Unable to start the microphone.");
      fail(error.name === "NotAllowedError" || error.name === "SecurityError"
        ? "Microphone permission was denied. Allow access in browser settings and try again."
        : error.name === "NotFoundError" || error.name === "OverconstrainedError"
          ? "The selected microphone is unavailable. Choose another input and try again."
          : error.message);
      return false;
    }
  }, [changeStatus, fail, refreshDevices, runFrame]);

  const pause = useCallback(async () => {
    const context = contextRef.current;
    if (statusRef.current !== "active" || !context) return;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    await context.suspend();
    changeStatus("paused");
  }, [changeStatus]);

  const resume = useCallback(async () => {
    const context = contextRef.current;
    if (statusRef.current !== "paused" || !context) return;
    await context.resume();
    lastFrameRef.current = 0;
    changeStatus("active");
    frameRef.current = requestAnimationFrame(runFrame);
  }, [changeStatus, runFrame]);

  const stop = useCallback(() => {
    teardown();
    changeStatus("stopped");
    setError(null);
    setVolume(0);
    smoothedLevelRef.current = 0;
    lastFrameRef.current = 0;
  }, [changeStatus, teardown]);

  useEffect(() => {
    void refreshDevices();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleChange = () => { void refreshDevices(); };
    mediaDevices.addEventListener("devicechange", handleChange);
    return () => mediaDevices.removeEventListener("devicechange", handleChange);
  }, [refreshDevices]);

  useEffect(() => () => teardown(), [teardown]);

  return { status, volume, error, devices, start, pause, resume, stop, refreshDevices };
}
