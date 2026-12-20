import type { AppSettings, NoiseMode, ScenarioId, ScenarioMeta } from "./types";
import { DEFAULT_AVATAR } from "./avatar";

export const NOISE_MODES: NoiseMode[] = [
  { id: "silent", target: 18 },
  { id: "independent", target: 32 },
  { id: "partner", target: 48 },
  { id: "group", target: 66 },
  { id: "custom", target: 38 },
];

export const SCENARIOS: ScenarioMeta[] = [
  { id: "savanna", nameKey: "savanna", descriptionKey: "savannaDesc", subjectKey: "ecology", accent: "#c9894f", icon: "☀" },
];

export const SCENARIO_IDS: ScenarioId[] = SCENARIOS.map(({ id }) => id);

export const DEFAULT_SETTINGS: AppSettings = {
  language: "en",
  selectedScenario: "savanna",
  mode: "independent",
  customTarget: 38,
  sensitivity: 1,
  durationMinutes: 40,
  showVolume: false,
  progressionEnabled: true,
  milestoneNotifications: true,
  animationsEnabled: true,
  fullscreenOnStart: false,
  selectedDeviceId: "",
  activeClassId: "class-default",
  classes: [{ id: "class-default", name: "My class", mode: "independent", target: 32, durationMinutes: 40 }],
  avatar: DEFAULT_AVATAR,
  avatarName: "",
  savedCharacters: [],
  progressByScenario: {
    savanna: 0,
  },
};

export const MILESTONE_KEYS = ["milestoneOne", "milestoneTwo", "milestoneThree", "milestoneFour", "milestoneFive"] as const;
export const MILESTONE_AT = [30, 120, 300, 600, 1200];

export function getModeTarget(mode: AppSettings["mode"], customTarget: number): number {
  return mode === "custom" ? customTarget : NOISE_MODES.find((item) => item.id === mode)?.target ?? 32;
}
