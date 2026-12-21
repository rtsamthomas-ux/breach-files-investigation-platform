import { CASE_WALL_CLAIMS, WITNESS_PROFILES } from "../../lib/stage4-witnesses";
import { STAGE4_KEY } from "../answer-keys";
import { isMeaningfulText } from "../text-quality";

export type Stage4ScoringPayload = {
  claimEvaluations?: Record<
    string,
    { status?: string; citedEvidenceIds?: string[]; justification?: string }
  >;
  flaggedStatementIds?: string[];
  witnessNotes?: Record<string, { established?: string; disputed?: string; unknowns?: string }>;
  credibilityLedger?: Record<string, { reliability?: string; motive?: string; rationale?: string }>;
  accountPreference?: string;
  conferenceUnresolvedId?: string;
  conferenceExplainedId?: string;
  conferenceNextInquiryId?: string;
  conferenceFollowupStatementId?: string;
  followupRationale?: string;
};

const VALID_RELIABILITY = new Set(["high", "moderate", "low"]);
const VALID_MOTIVE = new Set(["benign", "unverified", "malicious"]);
const MIN_CORRECT_CLAIMS = 4;

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function calculateStage4Score(payload: Stage4ScoringPayload) {
  const claims = payload.claimEvaluations ?? {};
  const notes = payload.witnessNotes ?? {};
  const ledger = payload.credibilityLedger ?? {};
  const flaggedIds = new Set(payload.flaggedStatementIds ?? []);

  // 1. Claim verdicts (max 30): 5 per claim assessed correctly.
  const correctClaimIds = CASE_WALL_CLAIMS.filter(
    (claim) =>
      claims[claim.id]?.status ===
      STAGE4_KEY.claimStatuses[claim.id as keyof typeof STAGE4_KEY.claimStatuses],
  ).map((claim) => claim.id);
  const claimScore = correctClaimIds.length * 5;

  // 2. Correlation (max 20): a correct verdict backed by the evidence that tests it.
  const correlatedClaims = correctClaimIds.filter((id) => {
    const cited = claims[id]?.citedEvidenceIds ?? [];
    return (STAGE4_KEY.claimEvidence[id] ?? []).some((evidenceId) => cited.includes(evidenceId));
  }).length;
  const correlationScore = Math.min(20, correlatedClaims * 4 + (flaggedIds.size >= 2 ? 4 : 0));

  // 3. Justifications (max 10): real reasoning, counted only for correct verdicts.
  const justified = correctClaimIds.filter((id) =>
    isMeaningfulText(claims[id]?.justification, 25),
  ).length;
  const justificationScore = Math.round((justified / CASE_WALL_CLAIMS.length) * 10);

  // 4. Credibility ledger (max 20).
  let credibilityScore = 0;
  const mira = ledger["WIT-MV"];
  if (
    mira &&
    (mira.reliability === "high" || mira.reliability === "moderate") &&
    mira.motive === "unverified"
  ) {
    credibilityScore += 5;
  }
  const jonah = ledger["WIT-JP"];
  if (jonah?.reliability === "moderate" && jonah.motive === "benign") credibilityScore += 5;
  if (isMeaningfulText(ledger["WIT-ER"]?.rationale, 15)) credibilityScore += 5;
  if (isMeaningfulText(ledger["WIT-RS"]?.rationale, 15)) credibilityScore += 5;

  // 5. Case conference (max 20).
  const accountCorrect = payload.accountPreference === STAGE4_KEY.accountId;
  let conferenceScore = 0;
  if (accountCorrect) conferenceScore += 5;
  if (payload.conferenceUnresolvedId === STAGE4_KEY.unresolvedId) conferenceScore += 5;
  if (payload.conferenceExplainedId === STAGE4_KEY.explainedId) conferenceScore += 5;
  if (payload.conferenceNextInquiryId === STAGE4_KEY.inquiryId) conferenceScore += 5;

  const noteCount = WITNESS_PROFILES.filter((witness) => {
    const note = notes[witness.id];
    return note && [note.established, note.disputed, note.unknowns].some((value) => hasText(value));
  }).length;
  const claimsComplete = CASE_WALL_CLAIMS.every((claim) => {
    const evaluation = claims[claim.id];
    return Boolean(
      evaluation?.status &&
      Array.isArray(evaluation.citedEvidenceIds) &&
      evaluation.citedEvidenceIds.length > 0 &&
      isMeaningfulText(evaluation.justification, 25),
    );
  });
  const credibilityComplete = WITNESS_PROFILES.every((witness) => {
    const entry = ledger[witness.id];
    return Boolean(
      entry &&
      VALID_RELIABILITY.has(entry.reliability ?? "") &&
      VALID_MOTIVE.has(entry.motive ?? "") &&
      isMeaningfulText(entry.rationale, 15),
    );
  });
  const statementIds = new Set(
    WITNESS_PROFILES.flatMap((witness) => witness.statements.map((statement) => statement.id)),
  );
  const conferenceComplete = Boolean(
    payload.accountPreference &&
    payload.conferenceUnresolvedId &&
    payload.conferenceExplainedId &&
    payload.conferenceNextInquiryId &&
    statementIds.has(payload.conferenceFollowupStatementId ?? "") &&
    isMeaningfulText(payload.followupRationale, 25),
  );
  const notesComplete = noteCount === WITNESS_PROFILES.length;

  const score = Math.min(
    100,
    claimScore + correlationScore + justificationScore + credibilityScore + conferenceScore,
  );
  const enoughCorrectClaims = correctClaimIds.length >= MIN_CORRECT_CLAIMS;
  const requirementsMet =
    notesComplete && claimsComplete && credibilityComplete && conferenceComplete;

  return {
    score,
    breakdown: {
      claimScore,
      correlationScore,
      justificationScore,
      credibilityScore,
      conferenceScore,
      correctClaims: correctClaimIds.length,
    },
    requirements: {
      notesComplete,
      claimsComplete,
      credibilityComplete,
      conferenceComplete,
    },
    accountCorrect,
    enoughCorrectClaims,
    passed: requirementsMet && enoughCorrectClaims && accountCorrect && score >= 60,
  };
}
