import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, ChevronRight, XCircle } from "lucide-react";
import { recordStageScore } from "../lib/stage-scores";
import type { StageResult } from "../lib/stage-result";

export type { StageResult };

/** Called when the server confirms a pass. Receives the server's completed stage list when known. */
export type StageCompleteHandler = (completedStages?: number[]) => void;

export type ScoreArea = { key: string; label: string; max: number };

export function StageResultPanel({
  stageNumber,
  result,
  areas,
}: {
  stageNumber: number;
  result: StageResult;
  areas: ScoreArea[];
}) {
  const passed = result.success && result.passed;
  const label = String(stageNumber).padStart(2, "0");
  const panelRef = useRef<HTMLDivElement>(null);

  // Bring each new result into view and remember the best passing score.
  useEffect(() => {
    const panel = panelRef.current;
    if (panel && typeof panel.scrollIntoView === "function") {
      panel.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (passed) recordStageScore(stageNumber, result.score);
  }, [result, passed, stageNumber]);

  return (
    <div
      ref={panelRef}
      className={`mt-5 border p-4 ${
        passed ? "border-primary/40 bg-primary/5" : "border-warning/40 bg-warning/5"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-sm">
        <span className={`flex items-center gap-2 ${passed ? "text-primary" : "text-warning"}`}>
          {passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {passed ? `STAGE ${label} PASSED` : `STAGE ${label} NOT PASSED YET`}
        </span>
        <span className="text-xs text-muted-foreground">SERVER EVALUATION</span>
      </div>

      <div className="mt-3 flex items-baseline gap-3">
        <span className="font-mono text-3xl font-bold">{result.score}</span>
        <span className="font-mono text-sm text-muted-foreground">/ 100 POINTS</span>
      </div>

      {areas.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs sm:grid-cols-5">
          {areas.map((area) => {
            const value = result.breakdown[area.key];
            return (
              <div key={area.key} className="border border-border bg-background/60 p-2 font-mono">
                <div className="text-[10px] uppercase text-muted-foreground">{area.label}</div>
                <div className="mt-1 text-primary">
                  {typeof value === "number" ? value : 0} / {area.max}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{result.remarks}</p>

      {result.feedback.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs leading-relaxed">
          {result.feedback.map((note) => (
            <li key={note} className="flex items-start gap-2 text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ContinueButton({ label, onContinue }: { label: string; onContinue: () => void }) {
  return (
    <button
      onClick={onContinue}
      className="flex items-center gap-2 border border-primary bg-primary/10 px-5 py-3 font-mono text-xs font-bold tracking-wider text-primary transition-colors hover:bg-primary/20"
    >
      {label}
      <ChevronRight className="h-4 w-4" />
    </button>
  );
}

/** Explains why a submit button is still disabled. */
export function MissingRequirements({ items }: { items: (string | false)[] }) {
  const missing = items.filter((item): item is string => Boolean(item));
  if (missing.length === 0) return null;
  return (
    <div className="mt-3 text-xs leading-relaxed text-muted-foreground" aria-live="polite">
      <span className="font-medium text-foreground">Still needed before you can submit:</span>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {missing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
