export type CellValueType = "number" | "string" | "boolean" | "formula" | "empty" | "error";
export type RiskLevel = "Low" | "Medium" | "High";

export interface AuditCellInfo {
  rowIndex: number;       // 1-based data row
  address: string;        // e.g. "B5"
  value: unknown;
  formula: string | null;
  valueType: CellValueType;
  isAnomaly: boolean;
  anomalyReason: string | null;
}

export interface FormulaPattern {
  pattern: string;        // normalised shape, e.g. "SUM({range})"
  example: string;        // first raw formula seen
  count: number;
}

export interface ColumnAudit {
  header: string;
  colLetter: string;
  totalCells: number;
  emptyCells: number;
  consistencyScore: number;   // 0–100
  dominantType: CellValueType;
  formulaPatterns: FormulaPattern[];
  hasManualOverrides: boolean;
  riskLevel: RiskLevel;
  powerBiWarning: string | null;
  anomalies: AuditCellInfo[];
}

export interface AuditReport {
  fileName: string;
  sheetName: string;
  totalRows: number;
  headers: string[];
  columns: ColumnAudit[];
  overallRisk: RiskLevel;
}

export type AuditPhase = "idle" | "reading" | "auditing" | "done" | "error";
