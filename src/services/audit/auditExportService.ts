import { read, utils, writeFile } from "xlsx";
import type { AuditReport } from "@/types/audit";

export async function exportAuditReport(file: File, report: AuditReport): Promise<void> {
  // Re-read original to preserve formulas, formatting, all sheets
  const buffer = await file.arrayBuffer();
  const workbook = read(buffer, { type: "array", cellFormula: true });

  // ── Audit sheet ───────────────────────────────────────────────────────────
  const date = new Date().toLocaleDateString("et-EE");
  const totalAnomalies = report.columns.reduce((s, c) => s + c.anomalies.length, 0);
  const highRiskCols = report.columns.filter((c) => c.riskLevel === "High").length;

  const rows: unknown[][] = [
    [`Data Integrity Audit — ${report.fileName}`],
    [`Kuupäev: ${date}  |  Ridu: ${report.totalRows}  |  Üldine risk: ${report.overallRisk}  |  Kõrge risk: ${highRiskCols} veergu  |  Anomaaliad: ${totalAnomalies}`],
    [],

    // Column summary table
    ["VEERGUDE KOKKUVÕTE"],
    ["Veerg", "Täht", "Risk", "Consistency", "Valemimustrid", "Anomaaliad", "Käsitsi muudatused", "Power BI hoiatus"],
    ...report.columns.map((col) => [
      col.header,
      col.colLetter,
      col.riskLevel,
      `${col.consistencyScore}%`,
      col.formulaPatterns.length,
      col.anomalies.length,
      col.hasManualOverrides ? "JAH ⚠" : "Ei",
      col.powerBiWarning ?? "",
    ]),

    [],

    // Formula patterns table
    ["VALEMIMUSTRID"],
    ["Veerg", "Muster", "Näide", "Kordusi"],
    ...report.columns.flatMap((col) =>
      col.formulaPatterns.length > 0
        ? col.formulaPatterns.map((p) => [col.header, p.pattern, `=${p.example}`, p.count])
        : [[col.header, "—", "—", 0]]
    ),

    [],

    // Anomaly detail table
    ["ANOMAALIATE NIMEKIRI"],
    ["Veerg", "Lahter", "Rida", "Tüüp", "Väärtus", "Kirjeldus"],
    ...report.columns.flatMap((col) =>
      col.anomalies.map((a) => [
        col.header,
        a.address,
        a.rowIndex,
        a.valueType,
        a.formula ? `=${a.formula}` : String(a.value ?? ""),
        a.anomalyReason ?? "",
      ])
    ),
  ];

  const auditSheet = utils.aoa_to_sheet(rows);
  auditSheet["!cols"] = [
    { wch: 22 }, { wch: 7 }, { wch: 10 }, { wch: 13 },
    { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 65 },
  ];

  // Remove any previous audit sheet and append fresh one
  const existing = workbook.SheetNames.indexOf("Audit");
  if (existing !== -1) {
    workbook.SheetNames.splice(existing, 1);
    delete workbook.Sheets["Audit"];
  }
  utils.book_append_sheet(workbook, auditSheet, "Audit");

  writeFile(workbook, report.fileName.replace(/\.[^.]+$/, "_audit.xlsx"));
}
