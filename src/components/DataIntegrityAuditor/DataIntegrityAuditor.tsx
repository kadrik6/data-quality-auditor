import { useState, useCallback, useRef, useEffect } from "react";
import { auditFile } from "@/services/audit/excelAuditService";
import { exportAuditReport } from "@/services/audit/auditExportService";
import type { AuditReport, AuditPhase, ColumnAudit, RiskLevel } from "@/types/audit";

interface Session {
  report: AuditReport | null;
  phase: AuditPhase;
  error?: string;
  sourceFile: File | null;
}

const EMPTY: Session = { report: null, phase: "idle", sourceFile: null };

interface Props {
  initialFile?: File | null;
}

export function DataIntegrityAuditor({ initialFile }: Props) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [expandedCol, setExpandedCol] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setSession({ ...EMPTY, phase: "error", error: "Toetatud formaadid: .xlsx · .xls" });
      return;
    }
    try {
      setSession({ report: null, phase: "reading", sourceFile: file });
      const report = await auditFile(file);
      setSession({ report, phase: "done", sourceFile: file });
    } catch (err) {
      setSession({
        ...EMPTY,
        phase: "error",
        error: err instanceof Error ? err.message : "Tundmatu viga faili lugemisel",
      });
    }
  }, []);

  useEffect(() => {
    if (initialFile) handleFile(initialFile);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); },
    [handleFile]
  );

  const { report, phase, error, sourceFile } = session;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Data Integrity Auditor</h1>
            <p className="text-xs text-gray-400 mt-0.5">Valemid · Konsistentsus · Power BI riskid — kõik lokaalselt</p>
          </div>
          {phase === "done" && (
            <div className="flex gap-2">
              <button
                onClick={() => { setSession(EMPTY); setExpandedCol(null); }}
                className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                Uus fail
              </button>
              <button
                onClick={() => sourceFile && report && exportAuditReport(sourceFile, report)}
                className="text-xs px-3 py-1.5 rounded-lg bg-brand-500 text-white hover:bg-brand-600 transition-colors"
              >
                Ekspordi Audit XLSX
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">

        {/* Upload */}
        {(phase === "idle" || phase === "error") && (
          <div
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center justify-center gap-4 border-2 border-dashed border-gray-300 rounded-2xl p-16 cursor-pointer hover:border-brand-400 hover:bg-white transition-colors"
          >
            <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-2xl">🔍</div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">Lohista Excel fail siia või klõpsa</p>
              <p className="text-xs text-gray-400 mt-1">.xlsx · .xls — valemid loetakse täielikult</p>
            </div>
            {phase === "error" && <p className="text-sm text-red-500 font-medium">{error}</p>}
          </div>
        )}

        {/* Loading */}
        {(phase === "reading" || phase === "auditing") && (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 flex flex-col items-center gap-3">
            <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-gray-600">
              {phase === "reading" ? "Faili lugemine ja valemite parsimine..." : "Auditi arvutamine..."}
            </p>
          </div>
        )}

        {/* Results */}
        {phase === "done" && report && (
          <div className="space-y-5">

            {/* Summary bar */}
            <div className="bg-white rounded-2xl border border-gray-200 px-5 py-4 flex items-center gap-8">
              <div>
                <p className="text-xs text-gray-400">Üldine risk</p>
                <RiskBadge level={report.overallRisk} large />
              </div>
              <StatItem label="Failinimi" value={report.fileName} />
              <StatItem label="Andmeridu" value={report.totalRows} />
              <StatItem label="Veerge" value={report.columns.length} />
              <StatItem
                label="Kõrge risk"
                value={report.columns.filter((c) => c.riskLevel === "High").length}
                highlight={report.columns.some((c) => c.riskLevel === "High")}
              />
              <StatItem
                label="Käsitsi muudatused"
                value={report.columns.filter((c) => c.hasManualOverrides).length}
                highlight={report.columns.some((c) => c.hasManualOverrides)}
              />
              <StatItem
                label="Kokku anomaaliaid"
                value={report.columns.reduce((s, c) => s + c.anomalies.length, 0)}
              />
            </div>

            {/* Column cards */}
            <div className="grid grid-cols-1 gap-3">
              {report.columns.map((col) => (
                <ColumnCard
                  key={col.header}
                  col={col}
                  expanded={expandedCol === col.header}
                  onToggle={() => setExpandedCol(expandedCol === col.header ? null : col.header)}
                />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ── Column card ───────────────────────────────────────────────────────────────

function ColumnCard({ col, expanded, onToggle }: {
  col: ColumnAudit;
  expanded: boolean;
  onToggle: () => void;
}) {
  const borderColor = col.riskLevel === "High"
    ? "border-red-200"
    : col.riskLevel === "Medium"
    ? "border-amber-200"
    : "border-gray-200";

  return (
    <div className={`bg-white rounded-xl border ${borderColor} overflow-hidden`}>
      {/* Card header */}
      <button
        onClick={onToggle}
        className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-gray-50 transition-colors"
      >
        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-xs font-mono font-semibold text-gray-500">
          {col.colLetter}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-900 truncate">{col.header}</span>
            <RiskBadge level={col.riskLevel} />
          </div>
          <div className="flex items-center gap-4 mt-1">
            <Score value={col.consistencyScore} />
            <span className="text-xs text-gray-400">
              Tüüp: <span className="text-gray-600 font-medium">{col.dominantType}</span>
            </span>
            {col.formulaPatterns.length > 0 && (
              <span className="text-xs text-gray-400">
                Valemimustrid:{" "}
                <span className={`font-medium ${col.formulaPatterns.length > 2 ? "text-red-600" : "text-gray-600"}`}>
                  {col.formulaPatterns.length}
                  {col.formulaPatterns.length > 2 && " ⚠ KÕRGE RISK"}
                </span>
              </span>
            )}
            {col.anomalies.length > 0 && (
              <span className="text-xs text-amber-600 font-medium">{col.anomalies.length} anomaaliat</span>
            )}
          </div>
        </div>
        <span className="text-gray-300 text-sm">{expanded ? "▲" : "▼"}</span>
      </button>

      {/* Power BI warning */}
      {col.powerBiWarning && (
        <div className="px-5 pb-3 pt-0">
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-700">
            <span className="font-semibold">⚠ Power BI hoiatus: </span>
            {col.powerBiWarning}
          </div>
        </div>
      )}

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4 space-y-4">

          {/* Formula patterns */}
          {col.formulaPatterns.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">
                VALEMIMUSTRID
                {col.formulaPatterns.length > 2 && (
                  <span className="ml-2 text-red-600">({">"} 2 mustrit = High Risk)</span>
                )}
              </p>
              <div className="space-y-1">
                {col.formulaPatterns.map((p) => (
                  <div key={p.pattern} className="flex items-baseline gap-3 text-xs">
                    <code className="bg-gray-100 px-2 py-0.5 rounded font-mono text-gray-700">{p.pattern}</code>
                    <span className="text-gray-400">näide: <span className="font-mono text-gray-600">={p.example}</span></span>
                    <span className="text-gray-400 ml-auto">{p.count}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Anomaly list */}
          {col.anomalies.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">ANOMAALIAD ({col.anomalies.length})</p>
              <div className="rounded-lg border border-gray-100 overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="px-3 py-2 text-left text-gray-400 font-medium">Lahter</th>
                      <th className="px-3 py-2 text-left text-gray-400 font-medium">Väärtus</th>
                      <th className="px-3 py-2 text-left text-gray-400 font-medium">Kirjeldus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {col.anomalies.slice(0, 50).map((a) => (
                      <tr key={a.address} className="border-b border-gray-50 hover:bg-amber-50/40">
                        <td className="px-3 py-1.5 font-mono text-gray-600">{a.address}</td>
                        <td className="px-3 py-1.5 font-mono text-gray-700 max-w-[200px] truncate" title={String(a.value ?? "")}>
                          {a.formula ? `=${a.formula}` : String(a.value ?? "—")}
                        </td>
                        <td className="px-3 py-1.5 text-amber-700">{a.anomalyReason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {col.anomalies.length > 50 && (
                  <p className="px-3 py-2 text-xs text-gray-400 border-t border-gray-100">
                    Näidatakse 50 / {col.anomalies.length} anomaaliast
                  </p>
                )}
              </div>
            </div>
          )}

          {col.formulaPatterns.length === 0 && col.anomalies.length === 0 && (
            <p className="text-xs text-gray-400">Anomaaliaid ei tuvastatud. ✓</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Small components ──────────────────────────────────────────────────────────

function RiskBadge({ level, large }: { level: RiskLevel; large?: boolean }) {
  const colors: Record<RiskLevel, string> = {
    High: "bg-red-100 text-red-700 border-red-200",
    Medium: "bg-amber-100 text-amber-700 border-amber-200",
    Low: "bg-green-100 text-green-700 border-green-200",
  };
  return (
    <span className={`border rounded-md font-semibold ${large ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"} ${colors[level]}`}>
      {level === "High" ? "Kõrge risk" : level === "Medium" ? "Keskmine risk" : "Madal risk"}
    </span>
  );
}

function Score({ value }: { value: number }) {
  const color = value >= 85 ? "text-green-600" : value >= 70 ? "text-amber-600" : "text-red-600";
  return (
    <span className="text-xs text-gray-400">
      Konsistentsus: <span className={`font-semibold ${color}`}>{value}%</span>
    </span>
  );
}

function StatItem({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`text-sm font-semibold ${highlight ? "text-red-600" : "text-gray-900"}`}>{value}</p>
    </div>
  );
}
