export type RawRow = Record<string, unknown>;

export type ColumnType = "date" | "number" | "text" | "email" | "phone" | "unknown";

export interface ColumnMeta {
  header: string;
  detectedType: ColumnType;
  dateFormat?: string;
  normalizeTo?: string;
  trimWhitespace?: boolean;
  caseTransform?: "lower" | "upper" | "title" | null;
  replacements?: Array<{ from: string; to: string }>;
}

export interface CleaningRules {
  columns: ColumnMeta[];
  dropDuplicates: boolean;
  dropEmptyRows: boolean;
}

export type IssueType = "format_mismatch" | "empty_value" | "suspicious_value" | "parse_error";

export interface RowIssue {
  column: string;
  type: IssueType;
  original: unknown;
  suggestion: unknown;
  message: string;
}

export interface CleanedRow {
  index: number;
  original: RawRow;
  cleaned: RawRow;
  issues: RowIssue[];
  requiresReview: boolean;
}

export type CleaningPhase = "idle" | "parsing" | "analyzing" | "cleaning" | "done" | "error";

export interface CleaningSession {
  fileName: string;
  headers: string[];
  totalRows: number;
  sampleRows: RawRow[];
  rules: CleaningRules | null;
  rulesSource: "llm" | "heuristic" | null;
  results: CleanedRow[];
  phase: CleaningPhase;
  error?: string;
}
