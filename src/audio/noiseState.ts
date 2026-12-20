import type { NoiseMemory, NoiseState } from "../types";

export interface NoiseUpdate {
  volume: number;
  target: number;
  sensitivity: number;
  deltaSeconds: number;
}

export const INITIAL_NOISE_MEMORY: NoiseMemory = { pressure: 0, state: "ideal" };

export function rmsToRelativeLevel(rms: number, noiseFloor = 0.004, gain = 5.2): number {
  if (!Number.isFinite(rms) || rms <= noiseFloor) return 0;
  return Math.max(0, Math.min(100, ((rms - noiseFloor) * gain) * 100));
}

export function updateNoiseState(previous: NoiseMemory, update: NoiseUpdate): NoiseMemory {
  const { volume, target, sensitivity, deltaSeconds } = update;
  const elapsed = Math.max(0, Math.min(deltaSeconds, 0.25));
  const safeTarget = Math.max(1, target);
  const excessRatio = Math.max(0, (volume - safeTarget) / safeTarget);
  const pressure = volume > safeTarget
    ? Math.min(500, previous.pressure + (16 + excessRatio * 90) * sensitivity * elapsed)
    : Math.max(0, previous.pressure - (100 + Math.max(0, (safeTarget - volume) / safeTarget) * 24) * elapsed);

  let state: NoiseState;
  if (previous.state === "excessive" && pressure >= 220) state = "excessive";
  else if (pressure >= 300) state = "excessive";
  else if ((previous.state === "tooLoud" || previous.state === "excessive") && pressure >= 80) state = "tooLoud";
  else if (pressure >= 100) state = "tooLoud";
  else if (volume > safeTarget || pressure >= 16) state = "elevated";
  else if (volume <= safeTarget * 0.55 && pressure < 8) state = "ideal";
  else state = "appropriate";

  return { pressure, state };
}

export function describeNoiseState(state: NoiseState): string {
  switch (state) {
    case "ideal": return "A thriving environment";
    case "appropriate": return "Exploration is going well";
    case "elevated": return "Activity is slowing slightly";
    case "tooLoud": return "The environment is disturbed";
    case "excessive": return "Progress paused — let the room settle";
  }
}
