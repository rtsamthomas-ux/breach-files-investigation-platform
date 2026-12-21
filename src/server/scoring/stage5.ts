import { FACT_HYPOTHESIS_ITEMS, type IncidentResponseState } from "../../lib/stage5-response";
import { STAGE5_KEY } from "../answer-keys";
import { isMeaningfulText } from "../text-quality";

export interface IncidentResponseScoreBreakdown {
  containmentScore: number;
  preservationScore: number;
  scopeScore: number;
  decisionScore: number;
  reportScore: number;
  total: number;
  correctClassifications: number;
  decisionCorrect: boolean;
  hasDestructiveActions: boolean;
  hasDisproportionateShutdown: boolean;
  hasUnsafeRecovery: boolean;
  declaredPrematureBreach: boolean;
}

const MIN_CORRECT_CLASSIFICATIONS = 6;

function includesAny(selected: readonly string[], ids: readonly string[]): boolean {
  return selected.some((id) => ids.includes(id));
}

export function calculateIncidentResponseScore(
  state: IncidentResponseState,
): IncidentResponseScoreBreakdown {
  const { phase1, phase2, phase3, phase4 } = state;

  // 1. Containment (max 20)
  let containmentScore =
    phase1.selectedActionIds.filter((id) => STAGE5_KEY.appropriateActionIds.includes(id)).length *
    4;
  if (includesAny(phase1.selectedActionIds, STAGE5_KEY.disproportionateActionIds))
    containmentScore -= 6;
  containmentScore -=
    phase1.selectedActionIds.filter((id) => STAGE5_KEY.destructiveActionIds.includes(id)).length *
    10;
  containmentScore = Math.max(0, Math.min(20, containmentScore));

  // 2. Evidence preservation (max 20)
  let preservationScore =
    phase2.selectedSourceIds.filter((id) => STAGE5_KEY.criticalSourceIds.includes(id)).length * 3;
  preservationScore += Math.min(
    6,
    phase2.selectedSourceIds.filter((id) => STAGE5_KEY.highSourceIds.includes(id)).length * 2,
  );
  preservationScore -=
    phase2.selectedSourceIds.filter(
      (id) => STAGE5_KEY.distractorSourceIds.includes(id) && phase2.sourcePriorities[id] === 1,
    ).length * 3;
  if (isMeaningfulText(phase2.chainOfCustodyNotes, 20)) preservationScore += 2;
  preservationScore = Math.max(0, Math.min(20, preservationScore));

  // 3. Scope and recovery (max 20)
  const answeredScopeQuestions = Object.values(phase3.scopeResponses).filter((value) =>
    isMeaningfulText(value, 15),
  ).length;
  let scopeScore = Math.min(10, answeredScopeQuestions * 2);
  scopeScore += Math.min(
    8,
    phase3.selectedRecoveryStepIds.filter((id) => STAGE5_KEY.safeRecoveryStepIds.includes(id))
      .length * 2,
  );
  const hasUnsafeRecovery = includesAny(
    phase3.selectedRecoveryStepIds,
    STAGE5_KEY.unsafeRecoveryStepIds,
  );
  if (hasUnsafeRecovery) scopeScore -= 6;
  if (isMeaningfulText(phase3.recoveryPlanRationale, 20)) scopeScore += 2;
  scopeScore = Math.max(0, Math.min(20, scopeScore));

  // 4. Response decision and fact classification (max 20)
  const decisionCorrect = phase4.decisionId === STAGE5_KEY.decisionId;
  const correctClassifications = FACT_HYPOTHESIS_ITEMS.filter(
    (item) => phase4.classifications[item.id] === STAGE5_KEY.factCategories[item.id],
  ).length;
  const decisionScore = Math.min(
    20,
    (decisionCorrect ? 10 : 0) + Math.min(10, correctClassifications),
  );

  // 5. Written report (max 20)
  let reportScore = 0;
  if (isMeaningfulText(phase1.justification, 25)) reportScore += 4;
  if (isMeaningfulText(phase2.chainOfCustodyNotes, 25)) reportScore += 4;
  if (isMeaningfulText(phase3.recoveryPlanRationale, 25)) reportScore += 4;
  if (isMeaningfulText(phase4.decisionRationale, 25)) reportScore += 4;
  if (isMeaningfulText(phase4.nextInvestigationSteps, 20)) reportScore += 4;

  const total = containmentScore + preservationScore + scopeScore + decisionScore + reportScore;

  return {
    containmentScore,
    preservationScore,
    scopeScore,
    decisionScore,
    reportScore,
    total,
    correctClassifications,
    decisionCorrect,
    hasDestructiveActions: includesAny(phase1.selectedActionIds, STAGE5_KEY.destructiveActionIds),
    hasDisproportionateShutdown: includesAny(
      phase1.selectedActionIds,
      STAGE5_KEY.disproportionateActionIds,
    ),
    hasUnsafeRecovery,
    declaredPrematureBreach: phase4.decisionId === STAGE5_KEY.overreactiveDecisionId,
  };
}

export function isStage5Passing(result: IncidentResponseScoreBreakdown): boolean {
  return (
    result.total >= 60 &&
    result.decisionCorrect &&
    result.correctClassifications >= MIN_CORRECT_CLASSIFICATIONS &&
    !result.hasDestructiveActions &&
    !result.hasUnsafeRecovery
  );
}
