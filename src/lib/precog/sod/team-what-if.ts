import type { DualReleasePolicy } from "../controls/dual-release-policy";
import type { IndustryTemplate } from "../templates";
import type { Person } from "../types";
import { buildAssignments } from "./assignments";
import { independentReconciliationFromTeam } from "./derive-staff";
import {
  detectAssignments,
  sodDetectionOptions,
  type DetectedConflict,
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

function openKey(c: DetectedConflict): string {
  return `${c.personId}:${c.ruleId}`;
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

/**
 * Compare duty-conflict health before and after a draft team list, without
 * saving. Uses the same detection path as the live team and Start here.
 */
export function evaluateTeamWhatIf(
  tpl: Pick<IndustryTemplate, "people" | "roleTemplates" | "controls" | "id">,
  dualRelease: DualReleasePolicy,
  draftPeople: readonly Person[],
): TeamWhatIfReport {
  const opts = sodDetectionOptions(tpl as IndustryTemplate, dualRelease);
  const beforeAssignments = buildAssignments({
    people: tpl.people,
    roleTemplates: tpl.roleTemplates,
  });
  const afterAssignments = buildAssignments({
    people: [...draftPeople],
    roleTemplates: tpl.roleTemplates,
  });
  const before = detectAssignments({ ...opts, assignments: beforeAssignments });
  const after = detectAssignments({ ...opts, assignments: afterAssignments });
  const partial = thresholdCoverage(dualRelease);
  const beforeOpen = new Map(openFindings(before.conflicts, partial).map((c) => [openKey(c), c]));
  const afterOpen = new Map(openFindings(after.conflicts, partial).map((c) => [openKey(c), c]));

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
): Person[] {
  return people.map((p) =>
    p.id === personId ? { ...p, entitlements: [...entitlements] } : { ...p },
  ) as Person[];
}
