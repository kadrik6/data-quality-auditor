import { utils as xlsxUtils, writeFile } from "xlsx";
import { webLLMClient } from "@/services/llm/WebLLMClient";
import type { RawRow, CleaningRules, CleanedRow, RowIssue, ColumnMeta } from "@/types/excel";

// ── LLM analysis ─────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a data-cleaning assistant. Analyse the provided column headers and sample rows.
Return ONLY a JSON object matching this exact schema – no explanations, no markdown:
{
  "columns": [
    {
      "header": "<exact header string>",
      "detectedType": "date" | "number" | "text" | "email" | "phone" | "unknown",
      "dateFormat": "<optional, e.g. DD.MM.YYYY>",
      "normalizeTo": "<optional, e.g. YYYY-MM-DD>",
      "trimWhitespace": true | false,
      "caseTransform": "lower" | "upper" | "title" | null,
      "replacements": [{ "from": "<string>", "to": "<string>" }]
    }
  ],
  "dropDuplicates": true | false,
  "dropEmptyRows": true | false
}`;

export async function generateCleaningRules(
  headers: string[],
  sampleRows: RawRow[]
): Promise<{ rules: CleaningRules; source: "llm" | "heuristic" }> {
  if (webLLMClient.isLoaded()) {
    try {
      const payload = JSON.stringify({ headers, sampleRows }, null, 2);
      const raw = await webLLMClient.complete(payload, SYSTEM_PROMPT);
      const parsed = JSON.parse(raw);
      return { rules: validateRules(parsed), source: "llm" };
    } catch {
      // LLM failed — fall through to heuristics
    }
  }

  return { rules: heuristicRules(headers, sampleRows), source: "heuristic" };
}

// ── Heuristic fallback (no LLM needed) ───────────────────────────────────────

const DATE_PATTERNS: Array<{ re: RegExp; format: string }> = [
  { re: /^\d{1,2}\.\d{1,2}\.\d{4}$/, format: "DD.MM.YYYY" },
  { re: /^\d{4}-\d{2}-\d{2}$/, format: "YYYY-MM-DD" },
  { re: /^\d{1,2}\/\d{1,2}\/\d{4}$/, format: "DD/MM/YYYY" },
  { re: /^\d{1,2}-\d{1,2}-\d{4}$/, format: "DD-MM-YYYY" },
];
const NUMBER_RE = /^-?\d+([.,]\d+)?$/;
const EMAIL_HEADER_RE = /e.?mail|meil|post/i;
const DATE_HEADER_RE = /kuupäev|date|datum|aeg|time/i;
const PHONE_HEADER_RE = /telefon|phone|tel\b|mobile|mobiil/i;

function detectColumnType(header: string, values: string[]): ColumnMeta {
  const nonEmpty = values.filter(Boolean);
  if (nonEmpty.length === 0) return { header, detectedType: "unknown", trimWhitespace: true };

  if (EMAIL_HEADER_RE.test(header) || nonEmpty.every((v) => EMAIL_RE.test(v))) {
    return { header, detectedType: "email", trimWhitespace: true, caseTransform: "lower" };
  }

  if (PHONE_HEADER_RE.test(header)) {
    return { header, detectedType: "phone", trimWhitespace: true };
  }

  // Date detection: check header name then values
  if (DATE_HEADER_RE.test(header)) {
    const sample = nonEmpty[0];
    for (const { re, format } of DATE_PATTERNS) {
      if (re.test(sample.trim())) {
        return { header, detectedType: "date", dateFormat: format, normalizeTo: "YYYY-MM-DD", trimWhitespace: true };
      }
    }
    return { header, detectedType: "date", trimWhitespace: true };
  }

  const dateHits = nonEmpty.filter((v) => DATE_PATTERNS.some(({ re }) => re.test(v.trim())));
  if (dateHits.length / nonEmpty.length > 0.7) {
    const fmt = DATE_PATTERNS.find(({ re }) => re.test(dateHits[0].trim()))?.format ?? "DD.MM.YYYY";
    return { header, detectedType: "date", dateFormat: fmt, normalizeTo: "YYYY-MM-DD", trimWhitespace: true };
  }

  const numHits = nonEmpty.filter((v) => NUMBER_RE.test(v.trim()));
  if (numHits.length / nonEmpty.length > 0.8) {
    return { header, detectedType: "number", trimWhitespace: true };
  }

  return { header, detectedType: "text", trimWhitespace: true };
}

function heuristicRules(headers: string[], sampleRows: RawRow[]): CleaningRules {
  const columns = headers.map((h) => {
    const values = sampleRows.map((r) => String(r[h] ?? ""));
    return detectColumnType(h, values);
  });
  return { columns, dropDuplicates: true, dropEmptyRows: true };
}

function validateRules(raw: unknown): CleaningRules {
  if (typeof raw !== "object" || raw === null) throw new Error("LLM vastus pole objekt");
  const r = raw as Record<string, unknown>;
  const columns = Array.isArray(r.columns) ? (r.columns as ColumnMeta[]) : [];
  return {
    columns,
    dropDuplicates: r.dropDuplicates === true,
    dropEmptyRows: r.dropEmptyRows !== false,
  };
}

// ── Transformation engine ─────────────────────────────────────────────────────

export function applyCleaningRules(rows: RawRow[], rules: CleaningRules): CleanedRow[] {
  const seen = new Set<string>();
  const results: CleanedRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];

    if (rules.dropEmptyRows && isEmptyRow(row)) continue;

    const cleaned: RawRow = { ...row };
    const issues: RowIssue[] = [];

    for (const meta of rules.columns) {
      const { value, issue } = transformCell(row[meta.header], meta);
      cleaned[meta.header] = value;
      if (issue) issues.push(issue);
    }

    if (rules.dropDuplicates) {
      const key = JSON.stringify(cleaned);
      if (seen.has(key)) continue;
      seen.add(key);
    }

    results.push({
      index: i,
      original: row,
      cleaned,
      issues,
      requiresReview: issues.some(
        (iss) => iss.type === "format_mismatch" || iss.type === "parse_error"
      ),
    });
  }

  return results;
}

function transformCell(
  raw: unknown,
  meta: ColumnMeta
): { value: unknown; issue: RowIssue | null } {
  if (raw === null || raw === undefined || raw === "") {
    return {
      value: raw,
      issue: {
        column: meta.header,
        type: "empty_value",
        original: raw,
        suggestion: null,
        message: `Tühi väärtus veerus "${meta.header}"`,
      },
    };
  }

  let val = String(raw);

  if (meta.trimWhitespace) val = val.trim();

  if (meta.replacements) {
    for (const { from, to } of meta.replacements) {
      val = val.replaceAll(from, to);
    }
  }

  if (meta.caseTransform === "lower") val = val.toLowerCase();
  else if (meta.caseTransform === "upper") val = val.toUpperCase();
  else if (meta.caseTransform === "title") val = toTitleCase(val);

  if (meta.detectedType === "date" && meta.dateFormat) {
    const normalized = normalizeDate(val, meta.dateFormat);
    if (normalized === null) {
      return {
        value: val,
        issue: {
          column: meta.header,
          type: "format_mismatch",
          original: raw,
          suggestion: null,
          message: `Ei suutnud kuupäeva "${val}" teisendada formaadist ${meta.dateFormat}`,
        },
      };
    }
    return { value: normalized, issue: null };
  }

  if (meta.detectedType === "number") {
    const n = parseFloat(val.replace(",", "."));
    if (isNaN(n)) {
      return {
        value: val,
        issue: {
          column: meta.header,
          type: "suspicious_value",
          original: raw,
          suggestion: null,
          message: `Väärtus "${val}" ei ole number veerus "${meta.header}"`,
        },
      };
    }
    return { value: n, issue: null };
  }

  if (meta.detectedType === "email" && !EMAIL_RE.test(val)) {
    return {
      value: val,
      issue: {
        column: meta.header,
        type: "suspicious_value",
        original: raw,
        suggestion: null,
        message: `"${val}" ei tundu kehtiv e-posti aadress`,
      },
    };
  }

  return { value: val, issue: null };
}

// ── Export helpers ────────────────────────────────────────────────────────────

export function exportAsXlsx(results: CleanedRow[], fileName: string): void {
  const data = results.map((r) => r.cleaned);
  const ws = xlsxUtils.json_to_sheet(data);
  const wb = xlsxUtils.book_new();
  xlsxUtils.book_append_sheet(wb, ws, "Puhastatud");
  writeFile(wb, fileName.replace(/\.[^.]+$/, "_cleaned.xlsx"));
}

export function exportAsCsv(results: CleanedRow[]): void {
  if (results.length === 0) return;
  const headers = Object.keys(results[0].cleaned);
  const lines = [
    headers.join(";"),
    ...results.map((r) =>
      headers.map((h) => csvEscape(String(r.cleaned[h] ?? ""))).join(";")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, "cleaned.csv");
}

// ── Utilities ─────────────────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeDate(val: string, hint: string): string | null {
  const parts = val.split(/[.\-/]/);
  if (parts.length !== 3) return null;

  const isDMY = hint.startsWith("D");
  const [a, b, c] = parts.map((p) => parseInt(p, 10));
  if ([a, b, c].some(isNaN)) return null;

  const [day, month, year] = isDMY ? [a, b, c] : [c, b, a];
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) return null;

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toTitleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

function isEmptyRow(row: RawRow): boolean {
  return Object.values(row).every((v) => v === null || v === undefined || v === "");
}

function csvEscape(val: string): string {
  if (val.includes(";") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function triggerDownload(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
