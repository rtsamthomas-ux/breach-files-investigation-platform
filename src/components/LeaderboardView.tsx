import { useEffect, useState } from "react";
import { getLeaderboardServerFn } from "../api/submissions";
import { Trophy, Shield, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";

type LeaderboardEntry = {
  username: string;
  total_score: number;
  stages_completed: number;
  case_concluded: boolean;
  last_activity_at: string;
};

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LeaderboardView({
  currentUsername,
  onSignIn,
}: {
  /** Signed-in player's name, used to highlight their row. Undefined when signed out. */
  currentUsername?: string | undefined;
  onSignIn?: () => void;
} = {}) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string>("");

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const response = await getLeaderboardServerFn();
      setConnected(response.connected);
      setEntries((response.entries as LeaderboardEntry[]) || []);
      setMessage(response.message || "");
    } catch {
      setConnected(false);
      setMessage("Failed to reach server leaderboard endpoint.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border bg-card p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-sm uppercase tracking-widest text-primary">
            <Trophy className="h-5 w-5" />
            OPERATIONAL LEADERBOARD — CASE 07
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Authoritative, server-validated investigator rankings across all five forensic stages.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider ${
              connected
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : loading
                  ? "border-border text-muted-foreground"
                  : "border-warning/40 bg-warning/10 text-warning"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connected
                  ? "bg-emerald-400"
                  : loading
                    ? "bg-muted-foreground animate-pulse"
                    : "bg-warning animate-pulse"
              }`}
            />
            {loading && !connected
              ? "CONNECTING…"
              : connected
                ? "DATABASE SYNCED"
                : "OFFLINE / LOCAL"}
          </div>

          <button
            onClick={loadLeaderboard}
            disabled={loading}
            className="flex items-center gap-1.5 border border-border px-3 py-1 font-mono text-xs text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> REFRESH
          </button>
        </div>
      </div>

      {connected && !loading && !currentUsername && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="text-muted-foreground">
            Only signed-in investigators are ranked. Your progress on this device isn&apos;t listed
            here.
          </p>
          {onSignIn && (
            <button
              onClick={onSignIn}
              className="border border-primary px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-primary hover:bg-primary/10"
            >
              SIGN IN TO JOIN
            </button>
          )}
        </div>
      )}

      {!connected && !loading && (
        <div className="border border-border bg-background p-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-mono text-warning">
            <AlertCircle className="h-4 w-4" />
            LIVE LEADERBOARD NOTICE
          </div>
          <p className="mt-1 leading-relaxed">
            {message || "The live leaderboard is not available right now."}
            <br />
            Your stage results are still scored on the server and your progress is kept on this
            device. Rankings appear here for signed-in investigators.
          </p>
        </div>
      )}

      <div className="overflow-x-auto border border-border bg-card">
        <table className="w-full text-left font-mono text-xs">
          <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="p-3">Rank</th>
              <th className="p-3">Investigator</th>
              <th className="p-3">Stages Cleared</th>
              <th className="p-3">Total Score</th>
              <th className="p-3">Investigation Status</th>
              <th className="p-3">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.length > 0 ? (
              entries.map((entry, idx) => {
                const isYou = Boolean(currentUsername) && entry.username === currentUsername;
                return (
                  <tr
                    key={entry.username}
                    aria-current={isYou ? "true" : undefined}
                    className={
                      isYou
                        ? "bg-primary/10 outline outline-1 outline-primary/50"
                        : "hover:bg-muted/20"
                    }
                  >
                    <td className="p-3 font-bold text-primary">
                      {idx < 3 ? ["🥇", "🥈", "🥉"][idx] : `#${idx + 1}`}
                      {idx < 3 && <span className="sr-only">Rank {idx + 1}</span>}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                        {entry.username}
                        {isYou && (
                          <span className="border border-primary/50 px-1.5 text-[10px] text-primary">
                            YOU
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="font-semibold">{entry.stages_completed}</span> / 5 Stages
                    </td>
                    <td className="p-3">
                      <span className="font-bold text-foreground">{entry.total_score}</span> / 500
                      Pts
                    </td>
                    <td className="p-3">
                      {entry.case_concluded ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" /> CONCLUDED
                        </span>
                      ) : (
                        <span className="text-[11px] text-warning">ACTIVE INQUIRY</span>
                      )}
                    </td>
                    <td className="p-3 text-[11px] text-muted-foreground">
                      {entry.last_activity_at ? formatWhen(entry.last_activity_at) : "—"}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="p-10 text-center text-muted-foreground">
                  {loading ? (
                    "Loading leaderboard rankings..."
                  ) : (
                    <div className="mx-auto max-w-sm space-y-2">
                      <Trophy className="mx-auto h-8 w-8 text-primary/60" />
                      <p className="font-sans text-sm text-foreground">The board is empty.</p>
                      <p className="font-sans">
                        Sign in and pass a stage to be the first name on it.
                      </p>
                    </div>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
