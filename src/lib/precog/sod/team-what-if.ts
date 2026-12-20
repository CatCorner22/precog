import { mitigatedSodRuleIds } from "../controls/dual-release-summary";
import type { DualReleasePolicy } from "../controls/dual-release-policy";
import type { IndustryTemplate } from "../templates";
import type { Person, StaffComposition } from "../types";
import { buildAssignments } from "./assignments";
import { independentReconciliationFromTeam } from "./derive-staff";
import {
  controlOptions,
  detectAssignments,
  type DetectedConflict,
  type SodDetectionOptions,
  type SodDetectionReport,
} from "./detect";
import type { EntitlementId } from "./conflict-rules";
import { openFindings, thresholdCoverage } from "./open-findings";

export interface TeamWhatIfSummary {
  segregationHealth: number;
  critical: number;
  high: number;
  medium: number;
  peopleWithConflicts: number;
  unheldDuties: EntitlementId[];
  independentBankRec: boolean;
}

export interface TeamWhatIfChange {
  ruleId: string;
  personId: string;
  personName: string;
  title: string;
  severity: DetectedConflict["severity"];
}

export interface TeamWhatIfReport {
  before: TeamWhatIfSummary;
  after: TeamWhatIfSummary;
  opened: TeamWhatIfChange[];
  closed: TeamWhatIfChange[];
}

function summarize(report: SodDetectionReport, bankRec: boolean): TeamWhatIfSummary {
  const s = report.summary;
  return {
    segregationHealth: s.segregationHealth,
    critical: s.critical,
    high: s.high,
    medium: s.medium,
    peopleWithConflicts: s.peopleWithConflicts,
    unheldDuties: s.unheldDuties,
    independentBankRec: bankRec,
  };
}

function changeRow(c: DetectedConflict): TeamWhatIfChange {
  return {
    ruleId: c.ruleId,
    personId: c.personId,
    personName: c.personName,
    title: c.title,
    severity: c.severity,
  };
}

function detectionOptions(
  tpl: Pick<IndustryTemplate, "controls" | "id">,
  dualRelease: DualReleasePolicy,
  people: readonly Person[],
): SodDetectionOptions {
  return {
    ...controlOptions(tpl),
    industry: tpl.id,
    dualReleaseMitigatedRuleIds: mitigatedSodRuleIds(dualRelease, { people: [...people] }),
    dualReleaseThresholds: thresholdCoverage(dualRelease),
  };
}

/**
 * Compare duty-conflict health before and after a draft team list, without
 * saving. Uses the same detection path as the live team and Start here.
 */
export function evaluateTeamWhatIf(
  tpl: Pick<IndustryTemplate, "people" | "roleTemplates" | "controls" | "id">,
  dualRelease: DualReleasePolicy,
  draftPeople: readonly Person[],
  staff: StaffComposition,
): TeamWhatIfReport {
  const beforeAssignments = buildAssignments({
    people: tpl.people,
    roleTemplates: tpl.roleTemplates,
  });
  const afterAssignments = buildAssignments({
    people: [...draftPeople],
    roleTemplates: tpl.roleTemplates,
  });
  const beforeOpts = detectionOptions(tpl, dualRelease, tpl.people);
  const afterOpts = detectionOptions(tpl, dualRelease, draftPeople);
  const before = detectAssignments({ ...beforeOpts, assignments: beforeAssignments }, staff);
  const after = detectAssignments({ ...afterOpts, assignments: afterAssignments }, staff);
  const partial = thresholdCoverage(dualRelease);
  const beforeOpen = new Map(openFindings(before.conflicts, partial).map((c) => [c.id, c]));
  const afterOpen = new Map(openFindings(after.conflicts, partial).map((c) => [c.id, c]));

  const opened: TeamWhatIfChange[] = [];
  const closed: TeamWhatIfChange[] = [];
  for (const [key, c] of afterOpen) {
    if (!beforeOpen.has(key)) opened.push(changeRow(c));
  }
  for (const [key, c] of beforeOpen) {
    if (!afterOpen.has(key)) closed.push(changeRow(c));
  }
  opened.sort((a, b) => a.personName.localeCompare(b.personName) || a.title.localeCompare(b.title));
  closed.sort((a, b) => a.personName.localeCompare(b.personName) || a.title.localeCompare(b.title));

  return {
    before: summarize(
      before,
      independentReconciliationFromTeam(tpl.people, tpl.roleTemplates, tpl.id),
    ),
    after: summarize(
      after,
      independentReconciliationFromTeam([...draftPeople], tpl.roleTemplates, tpl.id),
    ),
    opened,
    closed,
  };
}

/** Replace one person's explicit duties on a copied team list. */
export function draftDutiesForPerson(
  people: readonly Person[],
  personId: string,
  entitlements: readonly EntitlementId[],
  opts: { clearTitleMark?: boolean } = {},
): Person[] {
  return people.map((p) => {
    if (p.id !== personId) return { ...p };
    return {
      ...p,
      entitlements: [...entitlements],
      ...(opts.clearTitleMark ? { dutiesFromTitle: undefined } : {}),
    };
  }) as Person[];
}
