// Best score per stage and the time the player started, kept on this device.
// Used for the finish screen; the server stays the source of truth for passing.

const SCORES_KEY = "breach-files:stage-scores";
const STARTED_KEY = "breach-files:started-at";

export type StageScores = Partial<Record<1 | 2 | 3 | 4 | 5, number>>;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readStageScores(): StageScores {
  const raw = storage()?.getItem(SCORES_KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const scores: StageScores = {};
    for (const id of [1, 2, 3, 4, 5] as const) {
      const value = (parsed as Record<string, unknown>)[id];
      if (typeof value === "number" && value >= 0 && value <= 100) scores[id] = value;
    }
    return scores;
  } catch {
    return {};
  }
}

/** Keeps the highest passing score for a stage. */
export function recordStageScore(stageId: number, score: number) {
  if (![1, 2, 3, 4, 5].includes(stageId)) return;
  const scores = readStageScores();
  const key = stageId as 1 | 2 | 3 | 4 | 5;
  if ((scores[key] ?? -1) >= score) return;
  scores[key] = score;
  storage()?.setItem(SCORES_KEY, JSON.stringify(scores));
}

export function markStarted() {
  const store = storage();
  if (store && !store.getItem(STARTED_KEY)) store.setItem(STARTED_KEY, String(Date.now()));
}

export function readStartedAt(): number | null {
  const value = Number(storage()?.getItem(STARTED_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** "42 min" or "1 h 5 min". */
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function clearScoresAndTimer() {
  storage()?.removeItem(SCORES_KEY);
  storage()?.removeItem(STARTED_KEY);
}
