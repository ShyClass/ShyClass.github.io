import { DEFAULT_SETTINGS, SCENARIO_IDS } from "./data";
import { isPreviousDefaultAvatar, normalizeAvatarAppearance } from "./avatar";
import type { AppSettings, ClassProfile, Language, NoiseModeId, SavedCharacter, ScenarioId } from "./types";

const STORAGE_KEY = "science-sanctuary.v1";
const languages: Language[] = ["en", "pl", "es", "fr"];
const modes: NoiseModeId[] = ["silent", "independent", "partner", "group", "custom"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isClassProfile(value: unknown): value is ClassProfile {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.name === "string"
    && typeof value.mode === "string"
    && modes.includes(value.mode as NoiseModeId)
    && typeof value.target === "number"
    && Number.isFinite(value.target)
    && typeof value.durationMinutes === "number";
}

function normalizeSavedCharacters(value: unknown): SavedCharacter[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): SavedCharacter[] => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.name !== "string" || !item.name.trim()) return [];
    const avatar = normalizeAvatarAppearance(item.avatar);
    return avatar ? [{ id: item.id, name: item.name.trim(), avatar }] : [];
  });
}

export function loadSettings(storage: Storage = localStorage): AppSettings {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return DEFAULT_SETTINGS;

    const storedProgress = isRecord(parsed.progressByScenario) ? parsed.progressByScenario : {};
    const progressByScenario = Object.fromEntries(
      SCENARIO_IDS.map((id) => {
        const value = storedProgress[id] ?? (id === "savanna" ? storedProgress.rainforest : undefined);
        return [id, typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0];
      }),
    ) as Record<ScenarioId, number>;
    const classes = Array.isArray(parsed.classes) ? parsed.classes.filter(isClassProfile) : DEFAULT_SETTINGS.classes;
    const storedAvatar = normalizeAvatarAppearance(parsed.avatar) ?? DEFAULT_SETTINGS.avatar;
    const language = languages.includes(parsed.language as Language) ? parsed.language as Language : DEFAULT_SETTINGS.language;
    const selectedScenario = SCENARIO_IDS.includes(parsed.selectedScenario as ScenarioId) ? parsed.selectedScenario as ScenarioId : DEFAULT_SETTINGS.selectedScenario;
    const mode = modes.includes(parsed.mode as NoiseModeId) ? parsed.mode as NoiseModeId : DEFAULT_SETTINGS.mode;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language,
      selectedScenario,
      mode,
      customTarget: typeof parsed.customTarget === "number" ? Math.min(90, Math.max(5, parsed.customTarget)) : DEFAULT_SETTINGS.customTarget,
      sensitivity: typeof parsed.sensitivity === "number" ? Math.min(2, Math.max(0.5, parsed.sensitivity)) : DEFAULT_SETTINGS.sensitivity,
      durationMinutes: typeof parsed.durationMinutes === "number" ? Math.max(1, Math.min(180, parsed.durationMinutes)) : DEFAULT_SETTINGS.durationMinutes,
      classes: classes.length ? classes : DEFAULT_SETTINGS.classes,
      activeClassId: typeof parsed.activeClassId === "string" && classes.some((item) => item.id === parsed.activeClassId) ? parsed.activeClassId : DEFAULT_SETTINGS.activeClassId,
      avatar: isPreviousDefaultAvatar(storedAvatar) ? DEFAULT_SETTINGS.avatar : storedAvatar,
      avatarName: typeof parsed.avatarName === "string" ? parsed.avatarName : DEFAULT_SETTINGS.avatarName,
      savedCharacters: normalizeSavedCharacters(parsed.savedCharacters),
      progressByScenario,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function clearSettings(storage: Storage = localStorage): boolean {
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
