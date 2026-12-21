import type { SubmitStageResponse } from "../api/submissions";

export type StageResult = SubmitStageResponse;

/** One line for the status area under the submit button. */
export function describeSubmission(result: StageResult): string {
  if (!result.success) return result.remarks;
  if (!result.passed)
    return `Not passed yet (${result.score}/100). Review the notes above and resubmit.`;
  if (result.persistedToSupabase) return `Passed and saved to your profile (${result.score}/100).`;
  return `Passed (${result.score}/100). Progress is saved on this device. Sign in to appear on the leaderboard.`;
}
