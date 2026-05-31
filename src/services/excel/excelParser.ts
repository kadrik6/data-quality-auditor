import { read, utils } from "xlsx";
import type { RawRow } from "@/types/excel";

export interface ParseResult {
  headers: string[];
  rows: RawRow[];
  fileName: string;
}

export async function parseExcelFile(file: File): Promise<ParseResult> {

  const buffer = await file.arrayBuffer();
  const workbook = read(buffer, { type: "array", cellDates: true });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Fail ei sisalda ühtegi lehte");

  const sheet = workbook.Sheets[sheetName];
  const rows = utils.sheet_to_json<RawRow>(sheet, { defval: null, raw: false });

  if (rows.length === 0) throw new Error("Leht on tühi");

  const headers = Object.keys(rows[0]);
  return { headers, rows, fileName: file.name };
}

export function getSampleRows(rows: RawRow[], count = 8): RawRow[] {
  return rows.slice(0, count);
}
