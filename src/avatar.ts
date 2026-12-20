export const AVATAR_HAIR_STYLES = [
  "buzz",
  "short",
  "quiff",
  "fringe",
  "sidePart",
  "undercut",
  "messy",
  "curly",
  "wavy",
  "long",
  "layered",
  "bob",
  "ponytail",
  "bun",
  "dreads",
  "mohawk",
  "hijab",
] as const;
export type AvatarHairStyle = typeof AVATAR_HAIR_STYLES[number];

export interface AvatarAppearance {
  hairStyle: AvatarHairStyle;
  height: number;
  hairColor: string;
  eyeColor: string;
  skinColor: string;
  shirtColor: string;
  trousersColor: string;
  shoesColor: string;
}

export const DEFAULT_AVATAR: AvatarAppearance = {
  hairStyle: "short",
  height: 170,
  hairColor: "#4a3027",
  eyeColor: "#302a27",
  skinColor: "#f0c29e",
  shirtColor: "#b8312c",
  trousersColor: "#356eae",
  shoesColor: "#28282a",
};

const PREVIOUS_DEFAULT_AVATAR: AvatarAppearance = {
  hairStyle: "short",
  height: 170,
  hairColor: "#4b342d",
  eyeColor: "#455d69",
  skinColor: "#e8b88e",
  shirtColor: "#77966a",
  trousersColor: "#526d83",
  shoesColor: "#453b39",
};

const CODE_PREFIX = "SS-AV1-";

export function isAvatarAppearance(value: unknown): value is AvatarAppearance {
  if (typeof value !== "object" || value === null) return false;
  const avatar = value as Record<string, unknown>;
  return AVATAR_HAIR_STYLES.includes(avatar.hairStyle as AvatarHairStyle)
    && typeof avatar.height === "number"
    && Number.isInteger(avatar.height)
    && avatar.height >= 140
    && avatar.height <= 200
    && ["hairColor", "eyeColor", "skinColor", "shirtColor", "trousersColor", "shoesColor"]
      .every((key) => typeof avatar[key] === "string" && /^#[\da-f]{6}$/i.test(avatar[key] as string));
}

export function normalizeAvatarAppearance(value: unknown): AvatarAppearance | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const avatar = value as Record<string, unknown>;
  const normalized = { ...avatar, height: avatar.height === undefined ? DEFAULT_AVATAR.height : avatar.height };
  return isAvatarAppearance(normalized) ? normalized : null;
}

export function isPreviousDefaultAvatar(avatar: AvatarAppearance): boolean {
  return avatar.hairStyle === PREVIOUS_DEFAULT_AVATAR.hairStyle
    && avatar.height === PREVIOUS_DEFAULT_AVATAR.height
    && avatar.hairColor === PREVIOUS_DEFAULT_AVATAR.hairColor
    && avatar.eyeColor === PREVIOUS_DEFAULT_AVATAR.eyeColor
    && avatar.skinColor === PREVIOUS_DEFAULT_AVATAR.skinColor
    && avatar.shirtColor === PREVIOUS_DEFAULT_AVATAR.shirtColor
    && avatar.trousersColor === PREVIOUS_DEFAULT_AVATAR.trousersColor
    && avatar.shoesColor === PREVIOUS_DEFAULT_AVATAR.shoesColor;
}

export function exportAvatarCode(avatar: AvatarAppearance): string {
  return `${CODE_PREFIX}${btoa(JSON.stringify(avatar))}`;
}

export function importAvatarCode(code: string): AvatarAppearance | null {
  if (!code.startsWith(CODE_PREFIX)) return null;
  try {
    return normalizeAvatarAppearance(JSON.parse(atob(code.slice(CODE_PREFIX.length))));
  } catch {
    return null;
  }
}
