import { createServerFn } from "@tanstack/react-start";
import { localLlmMiddleware } from "../llm/middleware";
import { parseProcedureDraftInput } from "../public-inputs";
import { draftLocally, type ProcedureDraft, type ProcedureDraftInput } from "./draft";

/**
 * Draft a procedure's steps from the owner's notes. The steps are the notes,
 * split into actions. Precog does not send the notes to a model and does not
 * add a step the notes do not contain. Anything that looks like a password,
 * card number or code is removed from the steps.
 */
export const draftProcedureSteps = createServerFn({ method: "POST" })
  .middleware([localLlmMiddleware])
  .validator((input: Partial<ProcedureDraftInput>): ProcedureDraftInput =>
    parseProcedureDraftInput(input),
  )
  .handler(async ({ data }): Promise<ProcedureDraft> => draftLocally(data));
