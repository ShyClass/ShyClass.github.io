import { normalizeAvatarAppearance } from "./avatar";
import type { SavedCharacter } from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeClassCode(value: string): string | null {
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{7}$/.test(code) ? code : null;
}

export function generateClassCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte & 31]).join("");
}

export function isClassCloudConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim());
}

function getCloudConfig(): { url: string; key: string } {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Class cloud is not configured.");
  return { url, key };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSavedCharacters(value: unknown): SavedCharacter[] {
  if (!Array.isArray(value) || value.length > 60) throw new Error("The shared class data is invalid.");

  return value.map((item) => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.name !== "string" || !item.name.trim()) {
      throw new Error("The shared class contains an invalid character.");
    }
    const avatar = normalizeAvatarAppearance(item.avatar);
    if (!avatar) throw new Error("The shared class contains an invalid avatar.");
    return { id: item.id, name: item.name.trim(), avatar };
  });
}

async function requestClassCloud(payload: Record<string, unknown>): Promise<unknown> {
  const { url, key } = getCloudConfig();
  const response = await fetch(`${url}/functions/v1/class-share`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
    },
    body: JSON.stringify(payload),
  });
  const responseText = await response.text();
  let responseBody: unknown = null;
  if (responseText) {
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      if (response.ok) throw new Error("Cloud returned an invalid response.");
    }
  }
  if (!response.ok) {
    const message = isRecord(responseBody) && typeof responseBody.error === "string"
      ? responseBody.error
      : `Cloud request failed (${response.status}).`;
    throw new Error(message);
  }
  return responseBody;
}

export async function saveClassToCloud(code: string, characters: SavedCharacter[]): Promise<void> {
  await requestClassCloud({ action: "save", code, characters });
}

export async function loadClassFromCloud(code: string): Promise<SavedCharacter[]> {
  const response = await requestClassCloud({ action: "load", code });
  if (!isRecord(response)) throw new Error("Cloud returned invalid class data.");
  return parseSavedCharacters(response.characters);
}
