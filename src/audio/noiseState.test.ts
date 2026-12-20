import { describe, expect, it } from "vitest";
import { INITIAL_NOISE_MEMORY, rmsToRelativeLevel, updateNoiseState } from "./noiseState";
import type { NoiseMemory } from "../types";

describe("relative microphone measurements", () => {
  it("ignores the noise floor and maps louder input to a bounded 0–100 value", () => {
    expect(rmsToRelativeLevel(0.002)).toBe(0);
    expect(rmsToRelativeLevel(0.05)).toBeGreaterThan(0);
    expect(rmsToRelativeLevel(1)).toBe(100);
  });
});

describe("noise-state accumulation and recovery", () => {
  it("does not jump to the highest state for one short loud sound", () => {
    const afterSpike = updateNoiseState(INITIAL_NOISE_MEMORY, {
      volume: 95,
      target: 32,
      sensitivity: 1,
      deltaSeconds: 0.08,
    });
    expect(afterSpike.state).toBe("elevated");
    expect(afterSpike.pressure).toBeLessThan(100);
  });

  it("escalates sustained loud input through warning states", () => {
    let memory = INITIAL_NOISE_MEMORY;
    for (let frame = 0; frame < 60; frame += 1) {
      memory = updateNoiseState(memory, { volume: 96, target: 32, sensitivity: 1, deltaSeconds: 0.1 });
    }
    expect(memory.state).toBe("excessive");
  });

  it("recovers gradually to an ideal state after the room becomes quiet", () => {
    let memory: NoiseMemory = { pressure: 380, state: "excessive" };
    for (let frame = 0; frame < 24; frame += 1) {
      memory = updateNoiseState(memory, { volume: 0, target: 32, sensitivity: 1, deltaSeconds: 0.25 });
    }
    expect(memory.state).toBe("ideal");
    expect(memory.pressure).toBe(0);
  });

  it("uses the selected target when classifying the same volume", () => {
    const atPartnerGoal = updateNoiseState(INITIAL_NOISE_MEMORY, {
      volume: 30,
      target: 48,
      sensitivity: 1,
      deltaSeconds: 0.1,
    });
    const aboveSilentGoal = updateNoiseState(INITIAL_NOISE_MEMORY, {
      volume: 30,
      target: 18,
      sensitivity: 1,
      deltaSeconds: 0.1,
    });
    expect(atPartnerGoal.state).toBe("appropriate");
    expect(aboveSilentGoal.state).toBe("elevated");
  });
});
