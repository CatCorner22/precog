import { describe, expect, it } from "vitest";
import { defaultProfile } from "../practice-profile";
import { getIndustryTemplate } from "../templates";
import { draftDutiesForPerson, evaluateTeamWhatIf } from "./team-what-if";
import type { EntitlementId } from "./conflict-rules";

describe("evaluateTeamWhatIf", () => {
  it("shows segregation and findings move when one person takes a conflicting duty", () => {
    const tpl = getIndustryTemplate("retail");
    const profile = defaultProfile("retail");
    const lead = tpl.people.find((p) => p.id === "p4");
    expect(lead).toBeDefined();
    const duties = [
      "create_vendor",
      "release_payment",
      "view_reports_only",
    ] satisfies EntitlementId[];
    const draft = draftDutiesForPerson(tpl.people, lead!.id, duties);
    const report = evaluateTeamWhatIf(tpl, profile.dualRelease, draft, profile.staff);
    expect(report.opened.length).toBeGreaterThan(0);
    expect(report.after.peopleWithConflicts).toBeGreaterThanOrEqual(
      report.before.peopleWithConflicts,
    );
  });

  it("returns no change when the draft matches the saved team", () => {
    const tpl = getIndustryTemplate("dental");
    const profile = defaultProfile("dental");
    const report = evaluateTeamWhatIf(tpl, profile.dualRelease, tpl.people, profile.staff);
    expect(report.before).toEqual(report.after);
    expect(report.opened).toEqual([]);
    expect(report.closed).toEqual([]);
  });
});
