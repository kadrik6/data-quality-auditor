import { useState, useCallback, useRef } from "react";
import { parseExcelFile, getSampleRows } from "@/services/excel/excelParser";
import {
  generateCleaningRules,
  applyCleaningRules,
  exportAsXlsx,
  exportAsCsv,
} from "@/services/excel/dataCleaningService";
import { webLLMClient } from "@/services/llm/WebLLMClient";
import type { CleaningSession, CleanedRow } from "@/types/excel";

const EMPTY_SESSION: CleaningSession = {
  fileName: "",
  headers: [],
  totalRows: 0,
  sampleRows: [],
  rules: null,
  rulesSource: null,
  results: [],
  phase: "idle",
};

type LlmButtonState = "idle" | "loading" | "ready" | "error";

export function ExcelCleaner() {
  const [session, setSession] = useState<CleaningSession>(EMPTY_SESSION);
  const [reviewFilter, setReviewFilter] = useState<"all" | "flagged">("all");
  const [llmState, setLlmState] = useState<LlmButtonState>("idle");
  const [llmProgress, setLlmProgress] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const setPhase = (phase: CleaningSession["phase"], error?: string) =>
    setSession((s) => ({ ...s, phase, error }));

  const loadLLM = useCallback(async () => {
    if (webLLMClient.isLoaded() || llmState === "loading") return;
    setLlmState("loading");
    setLlmProgress(0);
    try {
      await webLLMClient.load((p) => setLlmProgress(Math.round(p * 100)));
      setLlmState("ready");
    } catch {
      setLlmState("error");
    }
  }, [llmState]);

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      setPhase("error", "Toetatud formaadid: .xlsx · .xls · .csv");
      return;
    }

    try {
      setSession({ ...EMPTY_SESSION, fileName: file.name, phase: "parsing" });

      const { headers, rows, fileName } = await parseExcelFile(file);
      const sampleRows = getSampleRows(rows);

      setSession((s) => ({ ...s, headers, totalRows: rows.length, sampleRows, phase: "analyzing" }));

      if (!webLLMClient.isLoaded() && llmState !== "error") {
        try {
          setLlmState("loading");
          await webLLMClient.load((p) => setLlmProgress(Math.round(p * 100)));
          setLlmState("ready");
        } catch {
          setLlmState("error");
          // Non-fatal — heuristics take over
        }
      }

      const { rules, source } = await generateCleaningRules(headers, sampleRows);
      setSession((s) => ({ ...s, rules, rulesSource: source, phase: "cleaning" }));

      const results = applyCleaningRules(rows, rules);
      setSession((s) => ({ ...s, results, fileName, phase: "done" }));
    } catch (err) {
      setLlmState((s) => (s === "loading" ? "error" : s));
      setPhase("error", err instanceof Error ? err.message : "Tundmatu viga faili töötlemisel");
    }
  }, [llmState]);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const flaggedCount = session.results.filter((r) => r.requiresReview).length;
  const visibleRows =
    reviewFilter === "flagged" ? session.results.filter((r) => r.requiresReview) : session.results;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Excel Data Cleaner</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Kõik töötlus toimub lokaalselt — andmed ei lahku sinu seadmest
            </p>
          </div>
          <div className="flex items-center gap-3">
            {session.phase === "done" && (
              <button
                onClick={() => { setSession(EMPTY_SESSION); setReviewFilter("all"); }}
                className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                Uus fail
              </button>
            )}
            <LlmButton state={llmState} progress={llmProgress} onClick={loadLLM} />
          </div>
        </div>

        {llmState === "loading" && (
          <div className="max-w-5xl mx-auto mt-3 flex items-center gap-3">
            <div className="flex-1 bg-sky-100 rounded-full h-1.5">
              <div
                className="bg-brand-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${llmProgress}%` }}
              />
            </div>
            <span className="text-xs text-sky-600">{llmProgress}%</span>
          </div>
        )}
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {(session.phase === "idle" || session.phase === "error") && (
          <div
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center justify-center gap-4 border-2 border-dashed border-gray-300 rounded-2xl p-16 cursor-pointer hover:border-brand-400 hover:bg-white transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={onInputChange}
            />
            <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-2xl">
              📊
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">
                Lohista Excel fail siia või klõpsa üleslaadimiseks
              </p>
              <p className="text-xs text-gray-400 mt-1">.xlsx · .xls · .csv</p>
            </div>
            {session.phase === "error" && (
              <p className="text-sm text-red-500 font-medium text-center max-w-md">
                {session.error}
              </p>
            )}
          </div>
        )}

        {(session.phase === "parsing" || session.phase === "analyzing" || session.phase === "cleaning") && (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 flex flex-col items-center gap-4">
            <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-gray-700">
              {session.phase === "parsing" && "Faili parsimine..."}
              {session.phase === "analyzing" &&
                (llmState === "loading"
                  ? `LLM allalaadimine... ${llmProgress}%`
                  : "Veergude analüüsimine...")}
              {session.phase === "cleaning" && `Puhastamine (${session.totalRows} rida)...`}
            </p>
            {llmState === "loading" && (
              <div className="w-full max-w-sm bg-gray-100 rounded-full h-1.5">
                <div
                  className="bg-brand-500 h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${llmProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {session.phase === "done" && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-6">
                <Stat label="Failinimi" value={session.fileName} />
                <Stat label="Ridu" value={session.results.length} />
                <Stat label="Veerge" value={session.headers.length} />
                {flaggedCount > 0 && <Stat label="Vajab ülevaatust" value={flaggedCount} highlight />}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => exportAsCsv(session.results)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  Ekspordi CSV
                </button>
                <button
                  onClick={() => { exportAsXlsx(session.results, session.fileName); }}
                  className="text-xs px-3 py-1.5 rounded-lg bg-brand-500 text-white hover:bg-brand-600 transition-colors"
                >
                  Ekspordi XLSX
                </button>
              </div>
            </div>

            {session.rules && session.rules.columns.length > 0 && (
              <div className={`border rounded-xl px-5 py-3 ${
                session.rulesSource === "llm" ? "bg-sky-50 border-sky-100" : "bg-gray-50 border-gray-200"
              }`}>
                <p className={`text-xs font-medium mb-2 ${
                  session.rulesSource === "llm" ? "text-sky-700" : "text-gray-500"
                }`}>
                  {session.rulesSource === "llm" ? "LLM tuvastatud reeglid" : "Heuristilised reeglid"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {session.rules.columns.map((col) => (
                    <span
                      key={col.header}
                      className={`text-xs rounded-lg px-2 py-1 border ${
                        session.rulesSource === "llm"
                          ? "bg-white border-sky-200 text-sky-800"
                          : "bg-white border-gray-200 text-gray-700"
                      }`}
                    >
                      <span className="font-medium">{col.header}</span>
                      {" · "}{col.detectedType}
                      {col.dateFormat && ` · ${col.dateFormat}`}
                      {col.caseTransform && ` · ${col.caseTransform}`}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {flaggedCount > 0 && (
              <div className="flex gap-1">
                {(["all", "flagged"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setReviewFilter(f)}
                    className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                      reviewFilter === f
                        ? "bg-white shadow-sm border border-gray-200 text-gray-900"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {f === "all" ? `Kõik read (${session.results.length})` : `Vajab ülevaatust (${flaggedCount})`}
                  </button>
                ))}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-3 py-2 text-left text-gray-400 font-medium">#</th>
                      {session.headers.map((h) => (
                        <th key={h} className="px-3 py-2 text-left min-w-[180px]">
                          <div className="font-semibold text-gray-700">{h}</div>
                          <div className="flex gap-3 mt-0.5 font-normal text-gray-400">
                            <span className="w-20">Enne</span>
                            <span className="w-20">Pärast</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.slice(0, 100).map((row) => (
                      <CleanedRowView key={row.index} row={row} headers={session.headers} />
                    ))}
                  </tbody>
                </table>
              </div>
              {visibleRows.length > 100 && (
                <p className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100">
                  Näidatakse 100 / {visibleRows.length} reast
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function LlmButton({ state, progress, onClick }: {
  state: LlmButtonState;
  progress: number;
  onClick: () => void;
}) {
  const label = {
    idle: "Laadi LLM (~700 MB)",
    loading: `Laadib… ${progress}%`,
    ready: "✓ LLM valmis",
    error: "LLM pole saadaval — töötab heuristikaga",
  }[state];

  return (
    <button
      onClick={onClick}
      disabled={state === "loading" || state === "ready"}
      title={state === "error" ? "Faili puhastamine töötab heuristilise analüüsiga" : undefined}
      className={`text-xs px-3 py-1.5 rounded-lg border transition-colors disabled:cursor-not-allowed ${
        state === "ready"
          ? "border-green-200 bg-green-50 text-green-700"
          : state === "error"
          ? "border-gray-200 text-gray-400 cursor-default"
          : "border-gray-200 hover:bg-gray-50 text-gray-700"
      }`}
    >
      {label}
    </button>
  );
}

function CleanedRowView({ row, headers }: { row: CleanedRow; headers: string[] }) {
  const issueMap = new Map(row.issues.map((i) => [i.column, i]));

  return (
    <tr className={`border-b border-gray-50 ${row.requiresReview ? "bg-amber-50/60" : "hover:bg-gray-50"}`}>
      <td className="px-3 py-2 text-gray-400">{row.index + 1}</td>
      {headers.map((h) => {
        const issue = issueMap.get(h);
        const orig = String(row.original[h] ?? "");
        const clean = String(row.cleaned[h] ?? "");
        const changed = orig !== clean;

        return (
          <td key={h} className="px-3 py-2">
            <div className="flex gap-3 items-center">
              <span
                className={`w-20 truncate block ${changed ? "line-through text-gray-400" : "text-gray-600"}`}
                title={orig}
              >
                {orig || <span className="text-gray-300 not-italic">—</span>}
              </span>
              <span
                className={`w-20 truncate block font-medium ${
                  issue?.type === "format_mismatch" || issue?.type === "parse_error"
                    ? "text-amber-600"
                    : issue?.type === "suspicious_value"
                    ? "text-orange-500"
                    : changed
                    ? "text-green-600"
                    : "text-gray-600 font-normal"
                }`}
                title={issue?.message ?? clean}
              >
                {clean || <span className="text-gray-300 font-normal">—</span>}
              </span>
            </div>
          </td>
        );
      })}
    </tr>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`text-sm font-semibold ${highlight ? "text-amber-600" : "text-gray-900"}`}>{value}</p>
    </div>
  );
}
