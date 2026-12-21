// ============================================================================
// SERVER-ONLY ANSWER KEYS
//
// Everything that decides whether an answer is right lives here and is imported
// only by code under src/server. Client components never import this file, so
// the keys are not shipped in the browser bundle.
// ============================================================================

// ----------------------------------------------------------------------------
// Stage 1: Network Investigation
// ----------------------------------------------------------------------------
export const STAGE1_KEY = {
  conclusion: "Access and staging are supported; external delivery is unconfirmed.",
  /** Records that establish the read and the internal staging. */
  supportingIds: ["SCH-01", "AUTH-05", "DOC-06", "EXP-09"],
  /** Record that shows delivery was not observed in the supplied window. */
  limitationIds: ["NET-10"],
  /** Records that are coincidental or belong to other hosts or people. */
  distractorIds: ["DNS-08", "NET-13", "AUTH-14"],
} as const;

// ----------------------------------------------------------------------------
// Stage 2: Access Investigation
// ----------------------------------------------------------------------------
export const STAGE2_KEY = {
  finding:
    "svc-exportbridge accessed the roadmap via a legitimate automated STS token and overprivileged inherited permissions triggered by Config v17; external delivery and human motive remain unestablished.",
  keyIds: [
    "IAM-POL-201",
    "CFG-AUD-202",
    "CFG-DEP-203",
    "ACL-CHK-206",
    "STS-ISS-208",
    "SCH-LOG-209",
    "WKR-CFG-210",
    "API-VAL-211",
    "AUTH-EVAL-212",
    "OBJ-RET-213",
    "KEY-ROT-215",
  ],
  distractorIds: ["AUTH-LOG-204", "DOC-WEB-205", "SEC-ALR-207"],
  preAccessIds: ["IAM-POL-201", "CFG-AUD-202", "ACL-CHK-206"],
  executionIds: ["STS-ISS-208", "AUTH-EVAL-212", "OBJ-RET-213"],
} as const;

// ----------------------------------------------------------------------------
// Stage 3: Evidence Analysis
// ----------------------------------------------------------------------------
export type Stage3Classification = "original" | "working_copy" | "incomplete" | "unrelated";
export type Stage3ClaimStatus = "supported" | "contradicted" | "unresolved";

export const STAGE3_KEY = {
  classifications: {
    "ART-ACQ-301": "original",
    "ART-EXP-302": "original",
    "ART-OBJ-303": "original",
    "ART-WRK-304": "working_copy",
    "ART-DUP-305": "unrelated",
    "ART-LOG-306": "original",
    "ART-VER-307": "original",
    "ART-COC-308": "original",
    "ART-EGR-309": "incomplete",
    "ART-EVD-310": "original",
    "ART-KMS-311": "original",
    "ART-PRX-312": "unrelated",
    "ART-RES-313": "incomplete",
    "ART-SAN-314": "unrelated",
  } satisfies Record<string, Stage3Classification>,
  claimStatuses: {
    "CLAIM-1": "supported",
    "CLAIM-2": "contradicted",
    "CLAIM-3": "supported",
    "CLAIM-4": "unresolved",
  } satisfies Record<string, Stage3ClaimStatus>,
  findingId: "V-FIND-C",
  limitationId: "V-LIM-B",
  nextStepId: "V-STEP-A",
} as const;

// ----------------------------------------------------------------------------
// Stage 4: Witness Investigation
// ----------------------------------------------------------------------------
export type Stage4ClaimStatus = "corroborated" | "contradicted" | "unverified";

export const STAGE4_KEY = {
  claimStatuses: {
    "CW-01": "corroborated",
    "CW-02": "contradicted",
    "CW-03": "contradicted",
    "CW-04": "corroborated",
    "CW-05": "contradicted",
    "CW-06": "unverified",
  } satisfies Record<string, Stage4ClaimStatus>,
  /** Evidence that best tests each claim. */
  claimEvidence: {
    "CW-01": ["CFG-AUD-202"],
    "CW-02": ["DOC-WEB-205", "SCH-LOG-209"],
    "CW-03": ["ART-PRX-312", "NET-13"],
    "CW-04": ["STS-ISS-208", "API-VAL-211"],
    "CW-05": ["ART-LOG-306"],
    "CW-06": ["CFG-AUD-202", "ADM-SES-214"],
  } as Record<string, readonly string[]>,
  accountId: "CONF-ACC-B",
  unresolvedId: "CONF-UNRES-C",
  explainedId: "CONF-EXP-A",
  inquiryId: "CONF-INQ-B",
} as const;

// ----------------------------------------------------------------------------
// Stage 5: Incident Response
// ----------------------------------------------------------------------------
const idList = (ids: string[]): readonly string[] => ids;

export const STAGE5_KEY = {
  appropriateActionIds: idList(["ACT-01", "ACT-02", "ACT-03", "ACT-04", "ACT-05"]),
  disproportionateActionIds: idList(["ACT-06"]),
  destructiveActionIds: idList(["ACT-07", "ACT-08"]),
  criticalSourceIds: idList(["SRC-01", "SRC-02", "SRC-03", "SRC-04"]),
  highSourceIds: idList(["SRC-05", "SRC-06", "SRC-07"]),
  distractorSourceIds: idList(["SRC-08", "SRC-09", "SRC-10"]),
  safeRecoveryStepIds: idList(["REC-01", "REC-02", "REC-03", "REC-04", "REC-05"]),
  unsafeRecoveryStepIds: idList(["REC-06"]),
  decisionId: "DEC-OPT-B",
  overreactiveDecisionId: "DEC-OPT-A",
  factCategories: {
    "FH-01": "confirmed_fact",
    "FH-02": "confirmed_fact",
    "FH-03": "confirmed_fact",
    "FH-04": "reasonable_hypothesis",
    "FH-05": "reasonable_hypothesis",
    "FH-06": "unresolved_question",
    "FH-07": "unresolved_question",
    "FH-08": "unsupported_claim",
    "FH-09": "unsupported_claim",
    "FH-10": "unsupported_claim",
  } as Record<string, string>,
} as const;
