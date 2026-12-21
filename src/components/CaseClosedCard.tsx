import { useEffect, useState } from "react";
import { Check, Copy, RotateCcw, Trophy } from "lucide-react";
import {
  clearScoresAndTimer,
  formatDuration,
  readStageScores,
  readStartedAt,
  type StageScores,
} from "../lib/stage-scores";

const PROGRESS_STORAGE_KEY = "breach-files:completed-stages";

/** Finish-screen summary: total score, time taken, share and replay. */
export function CaseClosedCard({
  signedIn,
  onLeaderboard,
}: {
  signedIn: boolean;
  onLeaderboard: () => void;
}) {
  const [scores, setScores] = useState<StageScores>({});
  const [elapsed, setElapsed] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmReplay, setConfirmReplay] = useState(false);

  // Read after mount so the server render and the first client render match.
  useEffect(() => {
    setScores(readStageScores());
    const started = readStartedAt();
    if (started) setElapsed(formatDuration(Date.now() - started));
  }, []);

  const stageIds = [1, 2, 3, 4, 5] as const;
  const known = stageIds.filter((id) => typeof scores[id] === "number");
  const total = known.reduce((sum, id) => sum + (scores[id] ?? 0), 0);
  const allKnown = known.length === stageIds.length;

  const shareText = (siteUrl: string) =>
    [
      "I closed Case 07: The Glasshouse Incident in The Breach Files.",
      allKnown ? `Score: ${total} / 500.` : null,
      elapsed ? `Time: ${elapsed}.` : null,
      `Can you do better? ${siteUrl}`,
    ]
      .filter(Boolean)
      .join(" ");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareText(window.location.origin));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const replay = () => {
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // Storage can be blocked; the reload below still returns to the start.
    }
    clearScoresAndTimer();
    window.location.assign("/");
  };

  return (
    <section
      aria-labelledby="case-closed-title"
      className="border border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-6"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="font-mono text-xs tracking-widest text-primary">CASE CLOSED</div>
          <h2 id="case-closed-title" className="mt-1 text-2xl font-semibold">
            You solved the Glasshouse Incident.
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You kept to what the evidence shows and didn&apos;t guess at motives. That&apos;s the
            job.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-center">
          <div className="border border-border bg-background/60 px-5 py-3">
            <dt className="font-mono text-[10px] tracking-widest text-muted-foreground">
              TOTAL SCORE
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-primary">
              {allKnown ? total : "—"}
              <span className="text-sm text-muted-foreground"> / 500</span>
            </dd>
          </div>
          <div className="border border-border bg-background/60 px-5 py-3">
            <dt className="font-mono text-[10px] tracking-widest text-muted-foreground">
              TIME TAKEN
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold">{elapsed ?? "—"}</dd>
          </div>
        </dl>
      </div>

      <ol className="mt-5 grid grid-cols-5 gap-2" aria-label="Score by stage">
        {stageIds.map((id) => (
          <li key={id} className="border border-border bg-background/40 p-2 text-center">
            <div className="font-mono text-[10px] text-muted-foreground">
              STAGE {String(id).padStart(2, "0")}
            </div>
            <div className="mt-0.5 font-mono text-sm">{scores[id] ?? "—"}</div>
          </li>
        ))}
      </ol>
      {!allKnown && (
        <p className="mt-2 text-xs text-muted-foreground">
          Scores from another device or an earlier version aren&apos;t shown here.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          onClick={() => void copy()}
          className="flex items-center gap-2 bg-primary px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-primary-foreground hover:bg-primary/90"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "COPIED" : "COPY RESULT TO SHARE"}
        </button>
        <button
          onClick={onLeaderboard}
          className="flex items-center gap-2 border border-primary px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-primary hover:bg-primary/10"
        >
          <Trophy className="h-4 w-4" />
          VIEW THE LEADERBOARD
        </button>
        {!signedIn &&
          (confirmReplay ? (
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              This clears your progress on this device.
              <button
                onClick={replay}
                className="border border-warning px-3 py-2 font-mono text-xs font-bold text-warning hover:bg-warning/10"
              >
                YES, START OVER
              </button>
              <button
                onClick={() => setConfirmReplay(false)}
                className="px-2 py-2 font-mono text-xs hover:text-foreground"
              >
                CANCEL
              </button>
            </span>
          ) : (
            <button
              onClick={() => setConfirmReplay(true)}
              className="flex items-center gap-2 border border-border px-4 py-2.5 font-mono text-xs tracking-wider hover:border-primary"
            >
              <RotateCcw className="h-4 w-4" />
              PLAY AGAIN
            </button>
          ))}
      </div>
      {copied && (
        <p className="sr-only" role="status">
          Result copied to the clipboard.
        </p>
      )}
    </section>
  );
}
