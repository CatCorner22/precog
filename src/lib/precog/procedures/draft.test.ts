import { describe, expect, it } from "vitest";
import { parseProcedureDraftInput } from "../public-inputs";
import { draftLocally } from "./draft";
import { newProcedure, newStep, verifyProcedure, withProcedureEdit } from "./lifecycle";
import { normalizeProcedures } from "./normalize";

describe("drafting steps from the owner's notes, without the model", () => {
  it("splits notes into one action per step and drops filler", () => {
    const draft = draftLocally({
      notes: `1. First, I usually open Banking and pick the checking account
- then you match each line to the statement; tick the ones that agree.
Finally click Finish now`,
    });
    expect(draft.source).toBe("local");
    expect(draft.steps).toEqual([
      "Open Banking and pick the checking account.",
      "Match each line to the statement.",
      "Tick the ones that agree.",
      "Click Finish now.",
    ]);
  });

  it("reads a line that names what is needed first as a prerequisite", () => {
    const draft = draftLocally({
      notes: "Need: the bookkeeper login\nYou'll need last month's statement\nOpen Banking.",
    });
    expect(draft.prerequisites).toEqual(["The bookkeeper login", "Last month's statement"]);
    expect(draft.steps).toEqual(["Open Banking."]);
  });

  it("keeps a condition with its action, abbreviations inside a step, and hyphenated words whole", () => {
    expect(draftLocally({ notes: "If the deposit is over $10,000 then file a CTR" }).steps).toEqual(
      ["If the deposit is over $10,000 then file a CTR."],
    );
    expect(draftLocally({ notes: "Call Dr. Patel for approval" }).steps).toEqual([
      "Call Dr. Patel for approval.",
    ]);
    expect(draftLocally({ notes: "Deposit by 10 a.m. Friday" }).steps).toEqual([
      "Deposit by 10 a.m. Friday.",
    ]);
    expect(
      draftLocally({
        notes: "Next-day deposits go in the red bag\nSecond-shift manager counts the drawer",
      }).steps,
    ).toEqual(["Next-day deposits go in the red bag.", "Second-shift manager counts the drawer."]);
    expect(draftLocally({ notes: "First - open the safe. Then count it." }).steps).toEqual([
      "Open the safe.",
      "Count it.",
    ]);
  });

  it('keeps an action phrased as "need to" as a step, not a prerequisite', () => {
    const draft = draftLocally({
      notes: "Need to open Banking\nYou need to submit the report\nYou need to have the bank login",
    });
    expect(draft.steps).toEqual(["Open Banking.", "Submit the report."]);
    expect(draft.prerequisites).toEqual(["The bank login"]);
  });

  it("masks anything that looks like a password and never invents a purpose", () => {
    const draft = draftLocally({ notes: "Sign in with password: Summer2026! and open Reports." });
    expect(draft.steps.join(" ")).not.toContain("Summer2026");
    expect(draft.steps[0]).toContain("[removed]");
    expect(draft.purpose).toBe("");
  });

  it("caps the steps at the procedure's limit and each at its length", () => {
    const notes = Array.from({ length: 40 }, (_, i) => `Do thing ${i + 1}`).join("\n");
    expect(draftLocally({ notes }).steps).toHaveLength(25);
    const long = draftLocally({ notes: `Open ${"x".repeat(400)}` }).steps[0];
    expect(long.length).toBeLessThanOrEqual(300);
  });

  it("returns nothing from empty notes", () => {
    expect(draftLocally({ notes: "  \n - \n" }).steps).toEqual([]);
  });
});

describe("reading the drafting request", () => {
  it("reads the request, refusing the wrong kind of input", () => {
    expect(parseProcedureDraftInput({ notes: "n".repeat(3000), title: 7 })).toEqual({
      title: "7",
      placeName: "",
      module: "",
      notes: "n".repeat(2000),
      industryLabel: "small business",
    });
    expect(() => parseProcedureDraftInput(null)).toThrow();
    expect(() => parseProcedureDraftInput({ notes: { toString: null } })).toThrow();
  });
});

describe("the AI-draft mark on a step", () => {
  const today = "2026-09-28";
  const drafted = () =>
    newProcedure(
      {
        industry: "general",
        title: "Deposit",
        steps: [{ ...newStep("Count the drawer."), aiDrafted: true }, newStep("Seal the bag.")],
      },
      today,
    );

  it("survives a save and a reload, and is not part of what verification covers", () => {
    const p = drafted();
    const [stored] = normalizeProcedures([JSON.parse(JSON.stringify(p))], today);
    expect(stored.steps[0].aiDrafted).toBe(true);
    expect(stored.steps[1].aiDrafted).toBeUndefined();
    // Marked and verified (as a copy saved before this rule could be), then saved unmarked.
    const marked = { ...p, verifiedAt: today, verifiedBy: "owner", lastVerifiedAt: today };
    const { aiDrafted: _mark, ...unmarked } = p.steps[0];
    const resaved = withProcedureEdit(marked, { ...marked, steps: [unmarked, p.steps[1]] }, today);
    expect(resaved.verifiedAt).toBe(today);
    expect(resaved.version).toBe(p.version);
  });

  it("is cleared from every step when a person verifies the procedure", () => {
    const verified = verifyProcedure(drafted(), "owner", today);
    expect(verified.steps.some((s) => s.aiDrafted)).toBe(false);
  });
});
