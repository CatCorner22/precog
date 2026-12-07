import { describe, expect, it } from "vitest";
import { TERMS } from "./terms";

describe("TERMS", () => {
  it("never lists a current name as retired", () => {
    const current = Object.values(TERMS).flatMap((t) => [t.plain, t.tactical]);
    for (const term of Object.values(TERMS)) {
      for (const old of term.retired) expect(current).not.toContain(old);
    }
  });
});
