import { useMemo, useState } from "react";
import { FlaskConical, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { inputCls } from "@/components/ui/field-classes";
import { ChipPicker, type ChipOption } from "@/components/precog/builder/chips";
import { jobsForIndustry, jobCatalogEntry, seatDuties } from "@/lib/precog/onboarding/job-catalog";
import { draftDutiesForPerson, evaluateTeamWhatIf } from "@/lib/precog/sod/team-what-if";
import { OPERATING_DUTIES, type EntitlementId } from "@/lib/precog/sod/conflict-rules";
import { effectiveDuties } from "@/lib/precog/import/people-csv";
import type { DualReleasePolicy } from "@/lib/precog/controls/dual-release-policy";
import type { IndustryTemplate } from "@/lib/precog/templates";
import type { Person } from "@/lib/precog/types";

const dutyOptions: ChipOption[] = OPERATING_DUTIES.map((d) => ({
  id: d.id,
  label: d.label,
}));

/**
 * Live what-if on the Team tab: change one person's duties or apply a catalog
 * role and see segregation, open findings, and bank reconciliation move before
 * anything is saved.
 */
export function TeamWhatIfCard({
  tpl,
  people,
  dualRelease,
  onApply,
}: {
  tpl: IndustryTemplate;
  people: readonly Person[];
  dualRelease: DualReleasePolicy;
  onApply: (next: Person[]) => void;
}) {
  const active = useMemo(() => people.filter((p) => p.active), [people]);
  const [personId, setPersonId] = useState(() => active[0]?.id ?? "");
  const selected = active.find((p) => p.id === personId) ?? active[0];
  const baselineDuties = useMemo(
    () =>
      selected
        ? (effectiveDuties(selected, tpl.roleTemplates) as EntitlementId[])
        : ([] as EntitlementId[]),
    [selected, tpl.roleTemplates],
  );
  const [draftDuties, setDraftDuties] = useState<EntitlementId[]>(baselineDuties);
  const [catalogRoleId, setCatalogRoleId] = useState("");

  const catalogJobs = useMemo(
    () => jobsForIndustry(tpl.id).filter((j) => j.id !== "owner"),
    [tpl.id],
  );

  const draftPeople = useMemo(() => {
    if (!selected) return [...people];
    return draftDutiesForPerson(people, selected.id, draftDuties);
  }, [people, selected, draftDuties]);

  const report = useMemo(
    () => (selected ? evaluateTeamWhatIf(tpl, dualRelease, draftPeople) : null),
    [tpl, dualRelease, draftPeople, selected],
  );

  const changed = selected && [...draftDuties].sort().join() !== [...baselineDuties].sort().join();

  function pickPerson(id: string) {
    setPersonId(id);
    const person = active.find((p) => p.id === id);
    if (!person) return;
    setCatalogRoleId("");
    setDraftDuties(effectiveDuties(person, tpl.roleTemplates) as EntitlementId[]);
  }

  function pickCatalogRole(id: string) {
    setCatalogRoleId(id);
    const entry = jobCatalogEntry(id);
    if (!entry) return;
    setDraftDuties([...seatDuties(entry, tpl.id)]);
  }

  function reset() {
    if (!selected) return;
    setCatalogRoleId("");
    setDraftDuties(effectiveDuties(selected, tpl.roleTemplates) as EntitlementId[]);
  }

  if (!selected || !report) return null;

  const deltaSeg = report.after.segregationHealth - report.before.segregationHealth;
  const deltaCrit = report.after.critical - report.before.critical;
  const deltaHigh = report.after.high - report.before.high;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FlaskConical className="size-4 text-primary" aria-hidden />
          Try duty changes
        </CardTitle>
        <CardDescription>
          Preview only — nothing saves until you press Apply. Figures update as you change duties.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Person</span>
          <select
            className={inputCls}
            value={selected.id}
            onChange={(e) => pickPerson(e.target.value)}
          >
            {active.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.role}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Common role (fills duties for this line of business)</span>
          <select
            className={inputCls}
            value={catalogRoleId}
            onChange={(e) => pickCatalogRole(e.target.value)}
          >
            <option value="">Custom duties below</option>
            {catalogJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </label>
        <ChipPicker
          label="Money duties to preview"
          options={dutyOptions}
          selected={draftDuties}
          onToggle={(id) => {
            setCatalogRoleId("");
            const duty = id as EntitlementId;
            const set = new Set(draftDuties);
            if (set.has(duty)) set.delete(duty);
            else set.add(duty);
            const next = [...set] as EntitlementId[];
            setDraftDuties(next.length ? next : ["view_reports_only"]);
          }}
        />
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Duty separation score</dt>
            <dd>
              {report.before.segregationHealth} → {report.after.segregationHealth}
              {deltaSeg !== 0 && (
                <span className={deltaSeg < 0 ? " text-warn" : " text-muted"}>
                  {" "}
                  ({deltaSeg > 0 ? "+" : ""}
                  {deltaSeg})
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Independent bank reconciliation</dt>
            <dd>
              {report.before.independentBankRec ? "Yes" : "No"} →{" "}
              {report.after.independentBankRec ? "Yes" : "No"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Open critical / high findings</dt>
            <dd>
              {report.before.critical}/{report.before.high} → {report.after.critical}/
              {report.after.high}
              {(deltaCrit !== 0 || deltaHigh !== 0) && (
                <span className=" text-subtle">
                  {" "}
                  (Δ critical {deltaCrit > 0 ? "+" : ""}
                  {deltaCrit}, high {deltaHigh > 0 ? "+" : ""}
                  {deltaHigh})
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted">People with open findings</dt>
            <dd>
              {report.before.peopleWithConflicts} → {report.after.peopleWithConflicts}
            </dd>
          </div>
        </dl>
        {report.opened.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">Would open</p>
            <ul className="mt-1 list-inside list-disc text-subtle">
              {report.opened.slice(0, 5).map((c) => (
                <li key={`${c.personId}:${c.ruleId}`}>
                  {c.personName}: {c.title}
                </li>
              ))}
              {report.opened.length > 5 && <li>…and {report.opened.length - 5} more</li>}
            </ul>
          </div>
        )}
        {report.closed.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">Would close</p>
            <ul className="mt-1 list-inside list-disc text-subtle">
              {report.closed.slice(0, 5).map((c) => (
                <li key={`${c.personId}:${c.ruleId}`}>
                  {c.personName}: {c.title}
                </li>
              ))}
              {report.closed.length > 5 && <li>…and {report.closed.length - 5} more</li>}
            </ul>
          </div>
        )}
        {changed && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <Button size="sm" onClick={() => onApply(draftPeople)}>
              Apply to team
            </Button>
            <Button size="sm" variant="secondary" onClick={reset}>
              <RotateCcw className="size-4" aria-hidden />
              Reset preview
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
