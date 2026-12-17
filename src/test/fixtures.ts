/**
 * Builders the unit tests share, so a new required field on a domain type is
 * added in one place.
 */
import { getIndustryTemplate } from "@/lib/precog/templates";
import type { IndustryTemplate } from "@/lib/precog/templates/types";
import type { KnowledgeItem, KnowledgeRelation, Person, ProcessNode } from "@/lib/precog/types";
import type { ToolName } from "@/lib/precog/llm/types";

/** A critical, undocumented register entry named after its id. */
export function knowledgeItem(id: string, extra: Partial<KnowledgeItem> = {}): KnowledgeItem {
  return {
    id,
    name: id,
    criticality: "critical",
    category: "process",
    description: "",
    linkedProcessIds: [],
    ...extra,
  };
}

/** The general template with this team, register and process map (none by default). */
export function continuityTemplate(parts: {
  people: Person[];
  knowledge?: KnowledgeItem[];
  relations?: KnowledgeRelation[];
  processes?: ProcessNode[];
}): IndustryTemplate {
  return {
    ...getIndustryTemplate("general"),
    knowledge: [],
    relations: [],
    processes: [],
    ...parts,
  };
}

/** A process-layer node with no owners, controls or dependencies unless `extra` sets them. */
export function processNode(id: string, extra: Partial<ProcessNode> = {}): ProcessNode {
  return {
    id,
    name: id,
    layer: "process",
    description: "",
    dependencies: [],
    controlIds: [],
    ...extra,
  };
}

/**
 * `base` with its team replaced by these people (ids t1, t2, …, named
 * "Person 1", … unless a name is given), each holding the listed duties, and
 * no register marks or role templates.
 */
export function teamTemplate(
  base: IndustryTemplate,
  people: { name?: string; role: string; duties: string[] }[],
): IndustryTemplate {
  return {
    ...base,
    people: people.map((p, i) => ({
      id: `t${i + 1}`,
      name: p.name ?? `Person ${i + 1}`,
      role: p.role,
      active: true,
      entitlements: p.duties,
    })),
    relations: [],
    roleTemplates: {},
  };
}

/** Every Pioneer tool name; `satisfies` fails the typecheck when one is added or dropped. */
export const ALL_TOOL_NAMES = Object.keys({
  get_practice_snapshot: true,
  money_checks_summary: true,
  explain_money_check: true,
  get_coso_assessment: true,
  get_residual_portfolio: true,
  get_knowledge_spofs: true,
  get_register_checkins: true,
  get_planned_absences: true,
  get_knowledge_graph: true,
  get_process_records: true,
  run_precog_scenario: true,
  compare_scenario_futures: true,
  get_tornado_levers: true,
  get_insurance_cost_of_risk: true,
  get_sod_conflicts: true,
  simulate_variable_cascades: true,
  retrieve_guidance: true,
  get_leading_indicators: true,
  get_case_evidence: true,
  run_advanced_reasoning: true,
  run_meta_analysis: true,
} satisfies Record<ToolName, true>) as ToolName[];
