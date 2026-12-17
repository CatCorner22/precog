import type { Sql } from "@/lib/db";
import {
  assembleAccountExport,
  inlineReportLogos,
  type AccountExport,
  type ExportPage,
  type ExportPartRequest,
} from "@/lib/precog/account-export";
import { exportAccountPage } from "@/lib/precog/account-store";

/**
 * The whole account export as the download saves it: every part the first
 * part plans, joined, with each version's logo written back in place.
 */
export async function exportWholeAccount(
  sql: Sql,
  userId: string,
  firmUserId: string | null = null,
  budgetBytes?: number,
): Promise<AccountExport> {
  const request: ExportPartRequest = { section: "account" };
  const first = await exportAccountPage(sql, userId, firmUserId, request, budgetBytes);
  const pages: ExportPage[] = [first.page];
  for (const part of first.parts ?? []) {
    pages.push((await exportAccountPage(sql, userId, firmUserId, part, budgetBytes)).page);
  }
  return inlineReportLogos(assembleAccountExport(pages));
}
