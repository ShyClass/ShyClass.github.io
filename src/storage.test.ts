import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./data";
import { clearSettings, loadSettings, saveSettings } from "./storage";

describe("local settings persistence", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips the savanna scene, class and progress preferences", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      selectedScenario: "savanna" as const,
      classes: [{ id: "class-1", name: "Year 9 Science", mode: "partner" as const, target: 48, durationMinutes: 30 }],
      activeClassId: "class-1",
      avatar: { ...DEFAULT_SETTINGS.avatar, hairStyle: "bun" as const, shirtColor: "#b46a4f" },
      progressByScenario: { ...DEFAULT_SETTINGS.progressByScenario, savanna: 125 },
    };
    expect(saveSettings(settings)).toBe(true);
    expect(loadSettings()).toMatchObject({
      selectedScenario: "savanna",
      activeClassId: "class-1",
      avatar: { hairStyle: "bun", shirtColor: "#b46a4f" },
      progressByScenario: { savanna: 125 },
    });
  });

  it("persists named character appearances and ignores invalid saved entries", () => {
    const savedCharacters = [
      { id: "character-1", name: "Alex", avatar: { ...DEFAULT_SETTINGS.avatar, hairStyle: "wavy" as const } },
    ];
    const settings = { ...DEFAULT_SETTINGS, avatarName: "Riley", savedCharacters };

    expect(saveSettings(settings)).toBe(true);
    const stored = JSON.parse(localStorage.getItem("science-sanctuary.v1") ?? "{}");
    localStorage.setItem("science-sanctuary.v1", JSON.stringify({
      ...stored,
      savedCharacters: [...savedCharacters, { id: "invalid", name: " ", avatar: { hairStyle: "unknown" } }],
    }));
    expect(loadSettings()).toMatchObject({
      avatarName: "Riley",
      savedCharacters: [savedCharacters[0]],
    });
  });

  it("preserves saved rainforest progress when migrating to the savanna scene", () => {
    localStorage.setItem("science-sanctuary.v1", JSON.stringify({
      ...DEFAULT_SETTINGS,
      selectedScenario: "rainforest",
      progressByScenario: { rainforest: 125 },
    }));

    expect(loadSettings()).toMatchObject({
      selectedScenario: "savanna",
      progressByScenario: { savanna: 125 },
    });
  });

  it("falls back safely when stored JSON is invalid", () => {
    localStorage.setItem("science-sanctuary.v1", "{invalid json");
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("uses the default avatar for old or invalid saved avatar data", () => {
    localStorage.setItem("science-sanctuary.v1", JSON.stringify({ ...DEFAULT_SETTINGS, avatar: { hairStyle: "unknown" } }));
    expect(loadSettings().avatar).toEqual(DEFAULT_SETTINGS.avatar);
  });

  it("updates the former default avatar to the new reference-inspired colors", () => {
    localStorage.setItem("science-sanctuary.v1", JSON.stringify({
      ...DEFAULT_SETTINGS,
      avatar: {
        hairStyle: "short",
        hairColor: "#4b342d",
        eyeColor: "#455d69",
        skinColor: "#e8b88e",
        shirtColor: "#77966a",
        trousersColor: "#526d83",
        shoesColor: "#453b39",
      },
    }));
    expect(loadSettings().avatar).toEqual(DEFAULT_SETTINGS.avatar);
  });

  it("preserves customized legacy avatars and supplies the new height field", () => {
    localStorage.setItem("science-sanctuary.v1", JSON.stringify({
      ...DEFAULT_SETTINGS,
      avatar: {
        hairStyle: "curly",
        hairColor: "#a66c3b",
        eyeColor: "#3a755a",
        skinColor: "#c98c63",
        shirtColor: "#d97646",
        trousersColor: "#637248",
        shoesColor: "#54443c",
      },
    }));
    expect(loadSettings().avatar).toEqual({
      ...DEFAULT_SETTINGS.avatar,
      hairStyle: "curly",
      hairColor: "#a66c3b",
      eyeColor: "#3a755a",
      skinColor: "#c98c63",
      shirtColor: "#d97646",
      trousersColor: "#637248",
      shoesColor: "#54443c",
    });
  });

  it("clears the application settings key", () => {
    saveSettings(DEFAULT_SETTINGS);
    expect(clearSettings()).toBe(true);
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
