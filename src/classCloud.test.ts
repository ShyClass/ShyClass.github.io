import { describe, expect, it } from "vitest";
import { generateClassCode, normalizeClassCode } from "./classCloud";

describe("class sharing codes", () => {
  it("generates seven-character codes from an unambiguous alphabet", () => {
    expect(generateClassCode()).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
  });

  it("normalizes typed codes and rejects codes of the wrong shape", () => {
    expect(normalizeClassCode(" ab12xyz ")).toBe("AB12XYZ");
    expect(normalizeClassCode("short")).toBeNull();
    expect(normalizeClassCode("12345678")).toBeNull();
    expect(normalizeClassCode("ABC-123")).toBeNull();
  });
});
