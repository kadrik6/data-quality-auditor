import { read, utils } from "xlsx";
import type { CellObject } from "xlsx";
import type {
  AuditCellInfo,
  AuditReport,
  ColumnAudit,
  CellValueType,
  FormulaPattern,
  RiskLevel,
} from "@/types/audit";

export async function auditFile(file: File): Promise<AuditReport> {
  const buffer = await file.arrayBuffer();
  const workbook = read(buffer, { type: "array", cellFormula: true, cellDates: false });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Fail ei sisalda ühtegi lehte");

  const sheet = workbook.Sheets[sheetName];
  if (!sheet["!ref"]) throw new Error("Leht on tühi");

  const range = utils.decode_range(sheet["!ref"]);
  if (range.e.r <= range.s.r) throw new Error("Andmeid ei leitud (ainult päiserida)");

  // Headers from first row
  const headers: string[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const addr = utils.encode_cell({ r: range.s.r, c });
    headers.push(String((sheet[addr] as CellObject | undefined)?.v ?? `Veerg${c + 1}`));
  }

  // Collect cell info per column
  const columnCells: AuditCellInfo[][] = headers.map(() => []);
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    for (let ci = 0; ci < headers.length; ci++) {
      const addr = utils.encode_cell({ r, c: range.s.c + ci });
      const cell = sheet[addr] as CellObject | undefined;
      columnCells[ci].push(buildCellInfo(cell, r - range.s.r, addr));
    }
  }

  const columns = headers.map((header, i) =>
    auditColumn(header, utils.encode_col(range.s.c + i), columnCells[i])
  );

  const overallRisk: RiskLevel = columns.some((c) => c.riskLevel === "High")
    ? "High"
    : columns.some((c) => c.riskLevel === "Medium")
    ? "Medium"
    : "Low";

  return {
    fileName: file.name,
    sheetName,
    totalRows: range.e.r - range.s.r,
    headers,
    columns,
    overallRisk,
  };
}

// ── Cell helpers ──────────────────────────────────────────────────────────────

function buildCellInfo(cell: CellObject | undefined, rowIndex: number, address: string): AuditCellInfo {
  return {
    rowIndex,
    address,
    value: cell?.v ?? null,
    formula: cell?.f ?? null,
    valueType: detectCellType(cell),
    isAnomaly: false,
    anomalyReason: null,
  };
}

function detectCellType(cell: CellObject | undefined): CellValueType {
  if (!cell || cell.t === "z" || cell.v === undefined || cell.v === null || cell.v === "") return "empty";
  if (cell.f) return "formula";
  if (cell.t === "e") return "error";
  if (cell.t === "b") return "boolean";
  if (cell.t === "n") return "number";
  return "string";
}

// Strips cell/range addresses, leaving the structural shape of the formula.
// =SUM($B$2:$B$100)  →  SUM({range})
// =A2*B2+C2          →  {cell}*{cell}+{cell}
function normalizeFormula(formula: string): string {
  let n = formula;
  n = n.replace(/[A-Za-z0-9_]+!/g, "");                                   // remove sheet prefix
  n = n.replace(/\$?[A-Z]{1,3}\$?\d+:\$?[A-Z]{1,3}\$?\d+/gi, "{range}"); // ranges first
  n = n.replace(/\$?[A-Z]{1,3}\$?\d+/gi, "{cell}");                       // single cells
  return n.toUpperCase().trim();
}

// ── Column audit ──────────────────────────────────────────────────────────────

function auditColumn(header: string, colLetter: string, cells: AuditCellInfo[]): ColumnAudit {
  const nonEmpty = cells.filter((c) => c.valueType !== "empty");

  const dominantType = getDominantType(nonEmpty);
  const matching = nonEmpty.filter((c) => c.valueType === dominantType).length;
  const consistencyScore =
    nonEmpty.length === 0 ? 100 : Math.round((matching / nonEmpty.length) * 100);

  // Collect unique formula patterns
  const patternMap = new Map<string, { example: string; count: number }>();
  for (const cell of nonEmpty) {
    if (cell.formula) {
      const p = normalizeFormula(cell.formula);
      const e = patternMap.get(p);
      if (e) e.count++;
      else patternMap.set(p, { example: cell.formula, count: 1 });
    }
  }
  const formulaPatterns: FormulaPattern[] = [...patternMap.entries()].map(
    ([pattern, { example, count }]) => ({ pattern, example, count })
  );

  // Manual overrides: formula-dominated column where some cells have plain values
  const formulaCount = nonEmpty.filter((c) => c.valueType === "formula").length;
  const formulaRatio = nonEmpty.length > 0 ? formulaCount / nonEmpty.length : 0;
  const hasManualOverrides =
    formulaRatio > 0.5 && formulaCount < nonEmpty.length;

  // Anomaly flagging
  const anomalies: AuditCellInfo[] = [];
  for (const cell of cells) {
    const reasons: string[] = [];

    if (cell.valueType !== "empty" && cell.valueType !== dominantType) {
      reasons.push(`Tüüp "${cell.valueType}" erineb veeru enamustüübist "${dominantType}"`);
    }
    if (hasManualOverrides && cell.valueType !== "formula" && cell.valueType !== "empty") {
      reasons.push("Käsitsi sisestatud väärtus valemipõhises veerus");
    }
    if (cell.valueType === "error") {
      reasons.push("Lahtris on arvutusviga (#REF!, #DIV/0! vms)");
    }

    if (reasons.length > 0) {
      anomalies.push({ ...cell, isAnomaly: true, anomalyReason: reasons.join("; ") });
    }
  }

  // Risk level
  let riskLevel: RiskLevel;
  if (
    formulaPatterns.length > 2 ||
    consistencyScore < 70 ||
    nonEmpty.some((c) => c.valueType === "error")
  ) {
    riskLevel = "High";
  } else if (
    formulaPatterns.length === 2 ||
    consistencyScore < 85 ||
    hasManualOverrides
  ) {
    riskLevel = "Medium";
  } else {
    riskLevel = "Low";
  }

  const powerBiWarning = hasManualOverrides
    ? `Veerg "${header}" sisaldab käsitsi sisestatud väärtusi, mis ei vasta veeru ülejäänud loogikale. Power BI importimine on riskantne.`
    : null;

  return {
    header,
    colLetter,
    totalCells: cells.length,
    emptyCells: cells.length - nonEmpty.length,
    consistencyScore,
    dominantType,
    formulaPatterns,
    hasManualOverrides,
    riskLevel,
    powerBiWarning,
    anomalies,
  };
}

function getDominantType(cells: AuditCellInfo[]): CellValueType {
  if (cells.length === 0) return "empty";
  const counts = new Map<CellValueType, number>();
  for (const c of cells) counts.set(c.valueType, (counts.get(c.valueType) ?? 0) + 1);
  let best: CellValueType = "string";
  let bestCount = 0;
  for (const [type, count] of counts) {
    if (count > bestCount) { bestCount = count; best = type; }
  }
  return best;
}
