import type { AvatarAppearance } from "./avatar";

export type ScenarioId = "savanna";

export type NoiseState = "ideal" | "appropriate" | "elevated" | "tooLoud" | "excessive";
export type NoiseModeId = "silent" | "independent" | "partner" | "group" | "custom";
export type Language = "en" | "pl" | "es" | "fr";

export interface NoiseMode {
  id: NoiseModeId;
  target: number;
}

export interface ClassProfile {
  id: string;
  name: string;
  mode: NoiseModeId;
  target: number;
  durationMinutes: number;
}

export interface SavedCharacter {
  id: string;
  name: string;
  avatar: AvatarAppearance;
}

export interface AppSettings {
  language: Language;
  selectedScenario: ScenarioId;
  mode: NoiseModeId;
  customTarget: number;
  sensitivity: number;
  durationMinutes: number;
  showVolume: boolean;
  progressionEnabled: boolean;
  milestoneNotifications: boolean;
  animationsEnabled: boolean;
  fullscreenOnStart: boolean;
  selectedDeviceId: string;
  activeClassId: string;
  classes: ClassProfile[];
  avatar: AvatarAppearance;
  avatarName: string;
  savedCharacters: SavedCharacter[];
  progressByScenario: Record<ScenarioId, number>;
}

export interface NoiseMemory {
  pressure: number;
  state: NoiseState;
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface ScenarioMeta {
  id: ScenarioId;
  nameKey: string;
  descriptionKey: string;
  subjectKey: string;
  accent: string;
  icon: string;
}
