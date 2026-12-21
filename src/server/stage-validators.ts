import { STAGE3_ARTIFACTS, INVESTIGATIVE_CLAIMS, type ClaimStatus } from "../lib/stage3-evidence";
import type { IncidentResponseState } from "../lib/stage5-response";
import { STAGE1_KEY, STAGE2_KEY, STAGE3_KEY } from "./answer-keys";
import { calculateStage4Score, type Stage4ScoringPayload } from "./scoring/stage4";
import { calculateIncidentResponseScore, isStage5Passing } from "./scoring/stage5";
import { assertsUnprovenIntent, citedIds, isMeaningfulText } from "./text-quality";

// ============================================================================
// AUTHORITATIVE SERVER-SIDE VALIDATION & SCORING FOR STAGES 1 TO 5
//
// Browser clients send their answers; only the server knows the answer keys,
// computes the score, and decides whether a stage is passed.
// ============================================================================

export type SerializableValue =
  string | number | boolean | null | SerializableValue[] | { [key: string]: SerializableValue };

export type StageValidationResult = {
  stageId: number;
  score: number;
  maxScore: number;
  passed: boolean;
  /** Points per scoring area. Never contains the answers themselves. */
  breakdown: Record<string, SerializableValue>;
  remarks: string;
  /** Short, specific coaching notes. They point at weak areas without giving the answer away. */
  feedback: string[];
};

export const PASS_SCORE = 60;

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function uniqueIds(value: unknown): string[] {
  const ids = Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : typeof value === "string"
      ? value.split(/[\s,;]+/)
      : [];
  return [...new Set(ids.map((id) => id.toUpperCase().trim()).filter(Boolean))];
}

function intersect(ids: readonly string[], allowed: readonly string[]): string[] {
  return ids.filter((id) => allowed.includes(id));
}

// ----------------------------------------------------------------------------
// STAGE 1: Network Investigation
// ----------------------------------------------------------------------------
export type Stage1Payload = {
  finding?: string;
  evidenceIds?: string | string[];
  timelineIds?: string[];
  alternative?: string;
  nextEvidence?: string;
  reasoning?: string;
};

export function validateStage1(payload: Stage1Payload): StageValidationResult {
  const safePayload = asRecord(payload) as Stage1Payload;
  const finding = asText(safePayload.finding).trim();
  const submittedIds = uniqueIds(safePayload.evidenceIds);
  const reasoning = asText(safePayload.reasoning);

  const relevantIds = [...STAGE1_KEY.supportingIds, ...STAGE1_KEY.limitationIds];
  const supporting = intersect(submittedIds, STAGE1_KEY.supportingIds);
  const limitation = intersect(submittedIds, STAGE1_KEY.limitationIds);
  const distractors = intersect(submittedIds, STAGE1_KEY.distractorIds);

  const conclusionCorrect = finding === STAGE1_KEY.conclusion;
  const hasRead = submittedIds.includes("DOC-06");
  const hasStaging = submittedIds.includes("EXP-09");
  const alternativeOk = isMeaningfulText(safePayload.alternative, 20);
  const nextStepOk = isMeaningfulText(safePayload.nextEvidence, 20);
  const reasoningOk = isMeaningfulText(reasoning, 40);
  const reasoningCitesEvidence = citedIds(reasoning, relevantIds).length >= 2;

  const conclusionScore = conclusionCorrect ? 30 : 0;
  const evidenceScore = Math.max(
    0,
    Math.min(30, supporting.length * 6 + limitation.length * 6) - distractors.length * 5,
  );
  const overclaimsIntent = assertsUnprovenIntent(
    safePayload.alternative,
    safePayload.nextEvidence,
    reasoning,
  );
  const writtenScore = Math.max(
    0,
    (alternativeOk ? 10 : 0) +
      (nextStepOk ? 10 : 0) +
      (reasoningOk ? 10 : 0) +
      (reasoningOk && reasoningCitesEvidence ? 10 : 0) -
      (overclaimsIntent ? 15 : 0),
  );
  const score = Math.min(100, conclusionScore + evidenceScore + writtenScore);

  const passed =
    conclusionCorrect &&
    hasRead &&
    hasStaging &&
    alternativeOk &&
    nextStepOk &&
    reasoningOk &&
    reasoningCitesEvidence &&
    score >= PASS_SCORE;

  const feedback: string[] = [];
  if (!conclusionCorrect) {
    feedback.push(
      "Your primary conclusion claims more (or less) than the records show. Separate what is confirmed from what is only possible.",
    );
  }
  if (!hasRead || !hasStaging) {
    feedback.push("Cite the records that show the roadmap was actually read and then staged.");
  }
  if (limitation.length === 0) {
    feedback.push("Cite the record that limits what you can say about external delivery.");
  }
  if (distractors.length > 0) {
    feedback.push(
      `${distractors.length} cited record(s) involve a different host, person or time and weaken your report.`,
    );
  }
  if (!alternativeOk || !nextStepOk || !reasoningOk) {
    feedback.push("Write each explanation in full sentences that refer to the case evidence.");
  } else if (!reasoningCitesEvidence) {
    feedback.push("Reference at least two relevant record IDs inside your reasoning.");
  }
  if (overclaimsIntent) {
    feedback.push(
      "Your report states someone's intent as fact. The records show activity, not motive, so describe intent as unknown.",
    );
  }

  return {
    stageId: 1,
    score,
    maxScore: 100,
    passed,
    breakdown: {
      conclusionScore,
      evidenceScore,
      writtenScore,
      relevantRecordsCited: supporting.length + limitation.length,
      distractorsCited: distractors.length,
    },
    remarks: passed
      ? "Stage 01 report is defensible: access and staging are supported and delivery is correctly left unconfirmed."
      : "Stage 01 report is not yet defensible. Review the notes below and resubmit.",
    feedback,
  };
}

// ----------------------------------------------------------------------------
// STAGE 2: Access Investigation
// ----------------------------------------------------------------------------
export type Stage2Payload = {
  evidenceIds?: string | string[];
  finding?: string;
  timelineIds?: string[];
  establishedVsUnknown?: string;
  alternative?: string;
  nextEvidence?: string;
  reasoning?: string;
};

export function validateStage2(payload: Stage2Payload): StageValidationResult {
  const safePayload = asRecord(payload) as Stage2Payload;
  const submittedIds = uniqueIds(safePayload.evidenceIds);
  const timelineIds = uniqueIds(safePayload.timelineIds);
  const finding = asText(safePayload.finding).trim();

  const matchedKeyIds = intersect(submittedIds, STAGE2_KEY.keyIds);
  const matchedDistractions = intersect(submittedIds, STAGE2_KEY.distractorIds);
  const timelineDistractions = intersect(timelineIds, STAGE2_KEY.distractorIds);

  const isOptimalFinding = finding === STAGE2_KEY.finding;
  const evidenceScore = Math.min(25, matchedKeyIds.length * 5);
  const distractionScore =
    matchedDistractions.length === 0 ? 10 : matchedDistractions.length === 1 ? 5 : 0;
  const findingScore = isOptimalFinding ? 25 : 0;

  const relevantTimeline = intersect(timelineIds, STAGE2_KEY.keyIds).length;
  const hasPreAccessEvents = intersect(timelineIds, STAGE2_KEY.preAccessIds).length > 0;
  const hasExecutionEvents = intersect(timelineIds, STAGE2_KEY.executionIds).length > 0;
  const timelineScore = Math.max(
    0,
    Math.min(
      10,
      (relevantTimeline >= 5 ? 6 : relevantTimeline >= 3 ? 4 : relevantTimeline) +
        (hasPreAccessEvents && hasExecutionEvents ? 4 : 0),
    ) -
      timelineDistractions.length * 2,
  );

  const establishedOk = isMeaningfulText(safePayload.establishedVsUnknown, 40);
  const alternativeOk = isMeaningfulText(safePayload.alternative, 30);
  const nextEvidenceOk = isMeaningfulText(safePayload.nextEvidence, 30);
  const reasoningOk = isMeaningfulText(safePayload.reasoning, 50);
  const overclaimsIntent = assertsUnprovenIntent(
    safePayload.establishedVsUnknown,
    safePayload.alternative,
    safePayload.nextEvidence,
    safePayload.reasoning,
  );
  const writtenScore = Math.max(
    0,
    (establishedOk ? 8 : 0) +
      (alternativeOk ? 8 : 0) +
      (nextEvidenceOk ? 7 : 0) +
      (reasoningOk ? 7 : 0) -
      (overclaimsIntent ? 15 : 0),
  );

  const score = Math.min(
    100,
    evidenceScore + distractionScore + findingScore + timelineScore + writtenScore,
  );
  const passed =
    isOptimalFinding &&
    matchedKeyIds.length >= 4 &&
    matchedDistractions.length <= 1 &&
    establishedOk &&
    alternativeOk &&
    nextEvidenceOk &&
    reasoningOk &&
    score >= PASS_SCORE;

  const feedback: string[] = [];
  if (!isOptimalFinding) {
    feedback.push(
      "Your finding is not supported by the access records. Look at how the identity authenticated and why it was authorized, and avoid claims about intent.",
    );
  }
  if (matchedKeyIds.length < 4) {
    feedback.push(
      "Cite more of the policy, configuration, token and authorization records in the access chain.",
    );
  }
  if (matchedDistractions.length > 0) {
    feedback.push(
      `${matchedDistractions.length} cited record(s) are unrelated human or build activity. Check usernames, hosts and timing.`,
    );
  }
  if (timelineScore < 6) {
    feedback.push(
      "Your timeline should run from the policy and configuration set-up through token issue to the object read.",
    );
  }
  if (!establishedOk || !alternativeOk || !nextEvidenceOk || !reasoningOk) {
    feedback.push("Write each explanation in full sentences that refer to the case evidence.");
  }
  if (overclaimsIntent) {
    feedback.push(
      "Your report states someone's intent as fact. No access record proves motive, so describe it as unknown.",
    );
  }

  return {
    stageId: 2,
    score,
    maxScore: 100,
    passed,
    breakdown: {
      evidenceScore,
      distractionScore,
      findingScore,
      timelineScore,
      writtenScore,
      keyRecordsCited: matchedKeyIds.length,
      distractorsCited: matchedDistractions.length,
    },
    remarks: passed
      ? "Stage 02 access analysis verified: automated service access through over-broad permissions, with intent and delivery left unproven."
      : "Stage 02 access analysis is not yet defensible. Review the notes below and resubmit.",
    feedback,
  };
}

// ----------------------------------------------------------------------------
// STAGE 3: Evidence Analysis (The Evidence Lab)
// ----------------------------------------------------------------------------
export type Stage3Payload = {
  classifications?: Record<string, string>;
  comparisonsLedger?: Array<{ artifactA: string; artifactB: string; relation: string }>;
  claimAssessments?: Record<string, { status: ClaimStatus; citedArtifacts?: string[] }>;
  selectedFindingId?: string;
  selectedLimitationId?: string;
  selectedNextStepId?: string;
  alternativeTheory?: string;
  verdictArtifacts?: string[];
};

const STAGE3_RELATIONS = [
  "identical",
  "different",
  "altered_metadata",
  "incomparable",
  "corroborates",
];

function isPair(
  comparison: { artifactA: string; artifactB: string },
  first: string,
  second: string,
): boolean {
  return (
    (comparison.artifactA === first && comparison.artifactB === second) ||
    (comparison.artifactA === second && comparison.artifactB === first)
  );
}

export function validateStage3(payload: Stage3Payload): StageValidationResult {
  const safePayload = asRecord(payload) as Stage3Payload;
  const classifications = asRecord(safePayload.classifications);
  const knownArtifactIds = new Set(STAGE3_ARTIFACTS.map((artifact) => artifact.id));
  const comparisonsLedger = Array.isArray(safePayload.comparisonsLedger)
    ? safePayload.comparisonsLedger.filter(
        (item) =>
          item &&
          typeof item === "object" &&
          knownArtifactIds.has(item.artifactA) &&
          knownArtifactIds.has(item.artifactB) &&
          item.artifactA !== item.artifactB &&
          STAGE3_RELATIONS.includes(item.relation),
      )
    : [];
  const uniqueComparisons = new Set(
    comparisonsLedger.map((comparison) =>
      [comparison.artifactA, comparison.artifactB].sort().join(":"),
    ),
  );
  const claimAssessments = asRecord(safePayload.claimAssessments) as NonNullable<
    Stage3Payload["claimAssessments"]
  >;
  const verdictArtifacts = uniqueIds(safePayload.verdictArtifacts);

  // 1. Provenance (max 25)
  const classified = STAGE3_ARTIFACTS.filter((artifact) =>
    Boolean(classifications[artifact.id]),
  ).length;
  const correctClassifications = STAGE3_ARTIFACTS.filter(
    (artifact) =>
      classifications[artifact.id] ===
      STAGE3_KEY.classifications[artifact.id as keyof typeof STAGE3_KEY.classifications],
  ).length;
  const provenanceScore = Math.round((correctClassifications / STAGE3_ARTIFACTS.length) * 25);

  // 2. Hash integrity (max 25)
  const hasDigestCorroboration = comparisonsLedger.some(
    (c) => isPair(c, "ART-ACQ-301", "ART-VER-307") && c.relation === "corroborates",
  );
  const hasWorkingCopyDifference = comparisonsLedger.some(
    (c) =>
      isPair(c, "ART-ACQ-301", "ART-WRK-304") &&
      (c.relation === "different" || c.relation === "altered_metadata"),
  );
  const hasDecoyDistinguished = comparisonsLedger.some(
    (c) =>
      (c.artifactA === "ART-DUP-305" || c.artifactB === "ART-DUP-305") &&
      // The decoy has a different digest and size, so "different" is a correct reading too.
      (c.relation === "incomparable" || c.relation === "different"),
  );
  let integrityScore = 0;
  if (hasDigestCorroboration) integrityScore += 10;
  if (hasWorkingCopyDifference) integrityScore += 10;
  if (hasDecoyDistinguished || uniqueComparisons.size >= 3) integrityScore += 5;

  // 3. Claims (max 20)
  const correctClaims = INVESTIGATIVE_CLAIMS.filter(
    (claim) =>
      claimAssessments[claim.id]?.status ===
      STAGE3_KEY.claimStatuses[claim.id as keyof typeof STAGE3_KEY.claimStatuses],
  ).length;
  const claimScore = correctClaims * 5;

  // 4. Citations (max 15)
  let citationScore = 0;
  const claim1Cites = claimAssessments["CLAIM-1"]?.citedArtifacts ?? [];
  if (claim1Cites.includes("ART-ACQ-301") || claim1Cites.includes("ART-EXP-302"))
    citationScore += 4;
  if ((claimAssessments["CLAIM-2"]?.citedArtifacts ?? []).includes("ART-WRK-304"))
    citationScore += 3;
  if ((claimAssessments["CLAIM-3"]?.citedArtifacts ?? []).includes("ART-LOG-306"))
    citationScore += 4;
  if (verdictArtifacts.includes("ART-ACQ-301") && verdictArtifacts.includes("ART-VER-307")) {
    citationScore += 4;
  }
  citationScore = Math.min(15, citationScore);

  // 5. Verdict (max 15)
  const findingCorrect = asText(safePayload.selectedFindingId) === STAGE3_KEY.findingId;
  const limitationCorrect = asText(safePayload.selectedLimitationId) === STAGE3_KEY.limitationId;
  const nextStepCorrect = asText(safePayload.selectedNextStepId) === STAGE3_KEY.nextStepId;
  const alternativeOk = isMeaningfulText(safePayload.alternativeTheory, 30);
  const uncertaintyScore =
    (findingCorrect ? 5 : 0) +
    (limitationCorrect ? 4 : 0) +
    (nextStepCorrect ? 3 : 0) +
    (alternativeOk ? 3 : 0);

  const score = Math.min(
    100,
    provenanceScore + integrityScore + claimScore + citationScore + uncertaintyScore,
  );
  const workComplete =
    classified === STAGE3_ARTIFACTS.length &&
    uniqueComparisons.size >= 2 &&
    Object.keys(claimAssessments).length >= INVESTIGATIVE_CLAIMS.length;
  const passed = workComplete && findingCorrect && alternativeOk && score >= PASS_SCORE;

  const feedback: string[] = [];
  if (classified < STAGE3_ARTIFACTS.length) {
    feedback.push(
      `Classify every artifact in Phase 1 (${classified} of ${STAGE3_ARTIFACTS.length} done).`,
    );
  } else if (correctClassifications < 10) {
    feedback.push(
      "Several artifact classifications don't match their origin. Check source host, size and digest.",
    );
  }
  if (!hasDigestCorroboration || !hasWorkingCopyDifference) {
    feedback.push("Record the integrity comparisons for the primary image in Phase 2.");
  }
  if (correctClaims < INVESTIGATIVE_CLAIMS.length) {
    feedback.push(
      `${INVESTIGATIVE_CLAIMS.length - correctClaims} claim assessment(s) in Phase 3 are not supported by the artifacts.`,
    );
  }
  if (!findingCorrect) {
    feedback.push("Your verdict overstates or misreads what the artifacts establish.");
  }
  if (!alternativeOk) {
    feedback.push("Explain an alternative interpretation in full sentences.");
  }

  return {
    stageId: 3,
    score,
    maxScore: 100,
    passed,
    breakdown: {
      provenanceScore,
      integrityScore,
      claimScore,
      citationScore,
      uncertaintyScore,
    },
    remarks: passed
      ? "Stage 03 evidence analysis verified: internal staging is proven and external delivery remains unproven."
      : "Stage 03 evidence analysis is incomplete or not yet defensible.",
    feedback,
  };
}

// ----------------------------------------------------------------------------
// STAGE 4: Witness Investigation
// ----------------------------------------------------------------------------
export type Stage4Payload = Stage4ScoringPayload;

export function validateStage4(payload: Stage4Payload): StageValidationResult {
  const safePayload = asRecord(payload) as Stage4Payload;
  const evaluation = calculateStage4Score({
    claimEvaluations: asRecord(safePayload.claimEvaluations) as NonNullable<
      Stage4Payload["claimEvaluations"]
    >,
    flaggedStatementIds: Array.isArray(safePayload.flaggedStatementIds)
      ? safePayload.flaggedStatementIds.filter((id): id is string => typeof id === "string")
      : [],
    witnessNotes: asRecord(safePayload.witnessNotes) as NonNullable<Stage4Payload["witnessNotes"]>,
    credibilityLedger: asRecord(safePayload.credibilityLedger) as NonNullable<
      Stage4Payload["credibilityLedger"]
    >,
    accountPreference: asText(safePayload.accountPreference),
    conferenceUnresolvedId: asText(safePayload.conferenceUnresolvedId),
    conferenceExplainedId: asText(safePayload.conferenceExplainedId),
    conferenceNextInquiryId: asText(safePayload.conferenceNextInquiryId),
    conferenceFollowupStatementId: asText(safePayload.conferenceFollowupStatementId),
    followupRationale: asText(safePayload.followupRationale),
  });

  const { requirements } = evaluation;
  const feedback: string[] = [];
  if (!requirements.notesComplete)
    feedback.push("Record notes for every witness in the interview tab.");
  if (!requirements.claimsComplete) {
    feedback.push(
      "Give every claim on the case wall a status, at least one cited record, and a written justification.",
    );
  }
  if (!requirements.credibilityComplete) {
    feedback.push("Complete the credibility ledger for every witness, with a written rationale.");
  }
  if (!requirements.conferenceComplete) {
    feedback.push(
      "Answer every case-conference question, including the follow-up statement and its rationale.",
    );
  }
  if (!evaluation.enoughCorrectClaims) {
    feedback.push(
      `${evaluation.breakdown.correctClaims} of 6 claim verdicts match the technical records. Test each claim against logs, not testimony.`,
    );
  }
  if (!evaluation.accountCorrect) {
    feedback.push(
      "The account you preferred in the case conference is not the one the technical records support.",
    );
  }

  return {
    stageId: 4,
    score: evaluation.score,
    maxScore: 100,
    passed: evaluation.passed,
    breakdown: { ...evaluation.breakdown, ...requirements },
    remarks: evaluation.passed
      ? "Stage 04 witness evaluation corroborated: testimony was weighed against the technical record."
      : "Stage 04 witness evaluation is incomplete or not yet defensible.",
    feedback,
  };
}

// ----------------------------------------------------------------------------
// STAGE 5: Incident Response
// ----------------------------------------------------------------------------
export function validateStage5(payload: IncidentResponseState): StageValidationResult {
  let result: ReturnType<typeof calculateIncidentResponseScore>;
  try {
    result = calculateIncidentResponseScore(payload);
  } catch {
    return {
      stageId: 5,
      score: 0,
      maxScore: 100,
      passed: false,
      breakdown: { invalidPayload: true },
      remarks: "Invalid incident response submission. Review the form and try again.",
      feedback: [],
    };
  }
  const passed = isStage5Passing(result);

  const feedback: string[] = [];
  if (result.hasDestructiveActions) {
    feedback.push(
      "At least one containment action destroys evidence. A response that does that cannot pass.",
    );
  }
  if (result.hasDisproportionateShutdown) {
    feedback.push("One containment action is far broader than the incident requires.");
  }
  if (result.hasUnsafeRecovery) {
    feedback.push("One recovery step resumes the risky workflow before the fix is verified.");
  }
  if (!result.decisionCorrect) {
    feedback.push(
      "Your incident declaration does not match what the evidence establishes about access and delivery.",
    );
  }
  if (result.correctClassifications < 6) {
    feedback.push(
      `${result.correctClassifications} of 10 statements are classified correctly. Separate confirmed facts from hypotheses and unsupported claims.`,
    );
  }
  if (result.reportScore < 16) {
    feedback.push("Complete the written justifications in each phase in full sentences.");
  }

  return {
    stageId: 5,
    score: result.total,
    maxScore: 100,
    passed,
    breakdown: {
      containmentScore: result.containmentScore,
      preservationScore: result.preservationScore,
      scopeScore: result.scopeScore,
      decisionScore: result.decisionScore,
      reportScore: result.reportScore,
      hasDestructiveActions: result.hasDestructiveActions,
    },
    remarks: passed
      ? "Stage 05 incident response validated: proportionate containment with evidence preserved."
      : result.hasDestructiveActions
        ? "Response rejected: it destroys or alters evidence."
        : "Incident response plan is not yet defensible.",
    feedback,
  };
}
