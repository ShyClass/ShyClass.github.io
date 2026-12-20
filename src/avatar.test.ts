import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, exportAvatarCode, importAvatarCode } from "./avatar";

describe("avatar appearance codes", () => {
  it("round-trips an appearance through its share code", () => {
    const appearance = { ...DEFAULT_AVATAR, hairStyle: "bun" as const, height: 188, shirtColor: "#b46a4f" };
    expect(importAvatarCode(exportAvatarCode(appearance))).toEqual(appearance);
  });

  it("adds the default height when importing a share code made before height was added", () => {
    const { height, ...legacyAppearance } = DEFAULT_AVATAR;
    const legacyCode = `SS-AV1-${btoa(JSON.stringify(legacyAppearance))}`;
    expect(importAvatarCode(legacyCode)).toEqual({ ...legacyAppearance, height });
  });

  it("rejects malformed or unsupported appearance codes", () => {
    expect(importAvatarCode("not-a-code")).toBeNull();
    expect(importAvatarCode("SS-AV1-e30=")).toBeNull();
    const invalidHeightCode = `SS-AV1-${btoa(JSON.stringify({ ...DEFAULT_AVATAR, height: 201 }))}`;
    expect(importAvatarCode(invalidHeightCode)).toBeNull();
  });
});
