import { describe, expect, it } from "vitest";
import {
  validateStage1,
  validateStage2,
  validateStage3,
  validateStage4,
  validateStage5,
} from "../server/stage-validators";
import { INITIAL_RESPONSE_STATE } from "../lib/stage5-response";
import { STAGE3_ARTIFACTS } from "../lib/stage3-evidence";
import { STAGE2_KEY, STAGE3_KEY, STAGE4_KEY } from "../server/answer-keys";
import { isMeaningfulText } from "../server/text-quality";
import { normalizeSupabaseUrl } from "../lib/supabase-url";

const STAGE1_STRONG = {
  finding: "Access and staging are supported; external delivery is unconfirmed.",
  evidenceIds: "SCH-01, AUTH-05, DOC-06, EXP-09, NET-10",
  alternative: "A scheduled batch job could have staged the package without any external egress.",
  nextEvidence:
    "Request partner SFTP logs and full border firewall packet captures for the window.",
  reasoning:
    "DOC-06 shows the roadmap was read and EXP-09 shows it was staged internally, but NET-10 shows no external flow that matches the package.",
};

describe("Authoritative Server-side Stage Validators", () => {
  describe("Stage 1 - Network Investigation", () => {
    it("rejects incomplete submissions", () => {
      const result = validateStage1({});
      expect(result.score).toBe(0);
      expect(result.passed).toBe(false);
    });

    it("awards full points and passes a robust evidence-backed finding", () => {
      const result = validateStage1(STAGE1_STRONG);
      expect(result.score).toBe(100);
      expect(result.passed).toBe(true);
      expect(result.feedback).toEqual([]);
    });

    it("fails a report with the wrong conclusion even when everything else is strong", () => {
      const result = validateStage1({
        ...STAGE1_STRONG,
        finding:
          "External exfiltration is confirmed: the outbound connection carried the staged package.",
      });
      expect(result.passed).toBe(false);
      expect(result.score).toBe(70);
    });

    it("gives no written credit and no pass for filler text", () => {
      const filler = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
      const result = validateStage1({
        ...STAGE1_STRONG,
        alternative: filler,
        nextEvidence: filler,
        reasoning: filler,
      });
      expect(result.breakdown["writtenScore"]).toBe(0);
      expect(result.passed).toBe(false);
    });

    it("gives no credit for made-up record IDs", () => {
      const result = validateStage1({ ...STAGE1_STRONG, evidenceIds: "FAKE-01, FAKE-02" });
      expect(result.breakdown["evidenceScore"]).toBe(0);
      expect(result.passed).toBe(false);
    });

    it("does not reveal which IDs matched the answer key", () => {
      const result = validateStage1(STAGE1_STRONG);
      expect(JSON.stringify(result.breakdown)).not.toContain("DOC-06");
    });

    it("does not award extra evidence points for duplicate IDs", () => {
      const payload = {
        finding: "Access and staging are supported; external delivery is unconfirmed.",
        alternative: "A routine scheduled export could explain the staging activity.",
        nextEvidence: "Request recipient-side transfer logs for the relevant time window.",
        reasoning: "The read and staging records are present, while no delivery is confirmed.",
      };

      const single = validateStage1({ ...payload, evidenceIds: "EXP-09" });
      const repeated = validateStage1({ ...payload, evidenceIds: "EXP-09 EXP-09 EXP-09" });
      expect(repeated.score).toBe(single.score);
    });
  });

  describe("Stage 2 - Access Investigation", () => {
    const stage2Strong = {
      finding: STAGE2_KEY.finding,
      evidenceIds: STAGE2_KEY.keyIds.slice(0, 6),
      timelineIds: [...STAGE2_KEY.preAccessIds, ...STAGE2_KEY.executionIds],
      establishedVsUnknown:
        "Machine authentication was legitimate; human motive and any transmission after staging remain unproven.",
      alternative:
        "An oversight during a routine quarterly configuration update widened the export scope.",
      nextEvidence:
        "Review the merge request discussion and the SEC-5519 ticket history for approvals.",
      reasoning:
        "The service identity received a valid token, the policy evaluation permitted the read because the v17 regex widened scope, and the job then retrieved the object.",
    };

    it("passes a strong, evidence-backed access finding", () => {
      const result = validateStage2(stage2Strong);
      expect(result.score).toBeGreaterThanOrEqual(75);
      expect(result.passed).toBe(true);
    });

    it("fails when the finding is not the supported one", () => {
      const result = validateStage2({
        ...stage2Strong,
        finding: "A human operator stole the roadmap using stolen credentials.",
      });
      expect(result.passed).toBe(false);
    });

    it("fails when reasoning is missing", () => {
      const result = validateStage2({ ...stage2Strong, reasoning: "" });
      expect(result.passed).toBe(false);
    });

    it("counts only distinct evidence and timeline IDs", () => {
      const payload = {
        evidenceIds: ["IAM-POL-201"],
        timelineIds: ["IAM-POL-201", "STS-ISS-208", "OBJ-RET-213"],
        establishedVsUnknown:
          "Machine authentication is established; external delivery is unknown.",
        alternative: "A routine configuration change may explain the policy state.",
        nextEvidence: "Request the full change review and deployment records.",
      };
      const unique = validateStage2(payload);
      const repeated = validateStage2({
        ...payload,
        evidenceIds: ["IAM-POL-201", "IAM-POL-201", "IAM-POL-201"],
        timelineIds: [...payload.timelineIds, ...payload.timelineIds],
      });
      expect(repeated.score).toBe(unique.score);
    });
  });

  describe("Stage 3 - Evidence Analysis", () => {
    it("passes a complete, correct evidence analysis", () => {
      const result = validateStage3({
        classifications: { ...STAGE3_KEY.classifications },
        selectedFindingId: STAGE3_KEY.findingId,
        selectedLimitationId: STAGE3_KEY.limitationId,
        selectedNextStepId: STAGE3_KEY.nextStepId,
        alternativeTheory:
          "The working copy hash differs because local pax headers were added, not because of tampering.",
        claimAssessments: {
          "CLAIM-1": { status: "supported", citedArtifacts: ["ART-ACQ-301", "ART-EXP-302"] },
          "CLAIM-2": { status: "contradicted", citedArtifacts: ["ART-WRK-304"] },
          "CLAIM-3": { status: "supported", citedArtifacts: ["ART-LOG-306"] },
          "CLAIM-4": { status: "unresolved", citedArtifacts: ["ART-EGR-309", "ART-RES-313"] },
        },
        comparisonsLedger: [
          { artifactA: "ART-ACQ-301", artifactB: "ART-VER-307", relation: "corroborates" },
          { artifactA: "ART-ACQ-301", artifactB: "ART-WRK-304", relation: "altered_metadata" },
        ],
      });

      expect(result.score).toBeGreaterThanOrEqual(60);
      expect(result.passed).toBe(true);
    });

    it("does not pass when artifacts are left unclassified", () => {
      const result = validateStage3({
        selectedFindingId: STAGE3_KEY.findingId,
        alternativeTheory:
          "The working copy hash differs because local pax headers were added, not because of tampering.",
      });
      expect(result.passed).toBe(false);
    });

    it("does not award integrity points for duplicate or unknown artifact comparisons", () => {
      const result = validateStage3({
        comparisonsLedger: [
          { artifactA: "ART-UNKNOWN-1", artifactB: "ART-UNKNOWN-2", relation: "identical" },
          { artifactA: "ART-UNKNOWN-1", artifactB: "ART-UNKNOWN-2", relation: "identical" },
          { artifactA: "ART-UNKNOWN-3", artifactB: "ART-UNKNOWN-4", relation: "identical" },
        ],
      });
      expect(result.breakdown["integrityScore"]).toBe(0);
    });

    it("awards digest-corroboration points without calling a verification record byte-identical", () => {
      const result = validateStage3({
        comparisonsLedger: [
          { artifactA: "ART-ACQ-301", artifactB: "ART-VER-307", relation: "corroborates" },
        ],
      });

      expect(result.breakdown["integrityScore"]).toBe(10);
      const primaryImage = STAGE3_ARTIFACTS.find((artifact) => artifact.id === "ART-ACQ-301")!;
      const verificationRecord = STAGE3_ARTIFACTS.find(
        (artifact) => artifact.id === "ART-VER-307",
      )!;
      expect(primaryImage.sizeBytes).not.toBe(verificationRecord.sizeBytes);
    });

    it("does not award byte-identity points for the hash record itself", () => {
      const result = validateStage3({
        comparisonsLedger: [
          { artifactA: "ART-ACQ-301", artifactB: "ART-VER-307", relation: "identical" },
        ],
      });

      expect(result.breakdown["integrityScore"]).toBe(0);
    });
  });

  describe("Stage 4 - Witness Investigation", () => {
    it("validates witness claim corroboration against physical evidence", () => {
      const result = validateStage4({
        claimEvaluations: {
          "CW-01": {
            status: "corroborated",
            citedEvidenceIds: ["CFG-AUD-202"],
            justification: "Audit record confirms the configuration merge.",
          },
          "CW-02": {
            status: "contradicted",
            citedEvidenceIds: ["DOC-WEB-205"],
            justification: "The observed wiki view predates no export linkage.",
          },
          "CW-03": {
            status: "contradicted",
            citedEvidenceIds: ["ART-PRX-312"],
            justification: "Proxy metadata ties the request to telemetry, not export.",
          },
          "CW-04": {
            status: "corroborated",
            citedEvidenceIds: ["STS-ISS-208"],
            justification: "The machine token records the automated identity.",
          },
          "CW-05": {
            status: "contradicted",
            citedEvidenceIds: ["ART-LOG-306"],
            justification: "Collector clock skew explains the apparent sequence.",
          },
          "CW-06": {
            status: "unverified",
            citedEvidenceIds: ["ADM-SES-214"],
            justification: "Available logs do not establish malicious intent.",
          },
        },
        flaggedStatementIds: ["ST-MV-06", "ST-JP-06"],
        witnessNotes: {
          "WIT-MV": {
            established: "Config v17 merged.",
            disputed: "Intent is unproven.",
            unknowns: "Partner delivery.",
          },
          "WIT-ER": {
            established: "Wiki viewed.",
            disputed: "Export trigger.",
            unknowns: "Full timeline.",
          },
          "WIT-JP": {
            established: "Alert generated.",
            disputed: "Proxy attribution.",
            unknowns: "Remote delivery.",
          },
          "WIT-RS": {
            established: "Job ran.",
            disputed: "Collector timestamp.",
            unknowns: "Partner receipt.",
          },
        },
        credibilityLedger: {
          "WIT-MV": {
            reliability: "high",
            motive: "unverified",
            rationale: "Technical account is corroborated; intent remains unproven.",
          },
          "WIT-ER": {
            reliability: "moderate",
            motive: "unverified",
            rationale: "Some observations are corroborated, while attribution is speculative.",
          },
          "WIT-JP": {
            reliability: "moderate",
            motive: "benign",
            rationale: "Triage was reasonable but proxy attribution was mistaken.",
          },
          "WIT-RS": {
            reliability: "high",
            motive: "unverified",
            rationale:
              "Operational details are supported; partner certificate claim is unverified.",
          },
        },
        accountPreference: STAGE4_KEY.accountId,
        conferenceUnresolvedId: STAGE4_KEY.unresolvedId,
        conferenceExplainedId: STAGE4_KEY.explainedId,
        conferenceNextInquiryId: STAGE4_KEY.inquiryId,
        conferenceFollowupStatementId: "ST-MV-06",
        followupRationale:
          "Confirm whether the partner received the staged package and request their logs.",
      });

      expect(result.score).toBeGreaterThanOrEqual(75);
      expect(result.passed).toBe(true);
    });

    it("does not award citation points for unrecognized claim keys", () => {
      const payload = {
        claimEvaluations: {
          EXTRA_1: {
            status: "corroborated",
            justification: "A sufficiently long fabricated claim justification.",
          },
          EXTRA_2: {
            status: "corroborated",
            justification: "Another sufficiently long fabricated justification.",
          },
        },
      };
      const result = validateStage4(payload);
      expect(result.breakdown["correlationScore"]).toBe(0);
      expect(result.passed).toBe(false);
    });
  });

  describe("Stage 5 - Incident Response", () => {
    it("rejects destructive actions on the server", () => {
      const destructiveState = {
        ...INITIAL_RESPONSE_STATE,
        phase1: {
          ...INITIAL_RESPONSE_STATE.phase1,
          selectedActionIds: ["ACT-07"], // deleting staged package
        },
      };

      const result = validateStage5(destructiveState);
      expect(result.passed).toBe(false);
      expect(result.breakdown["hasDestructiveActions"]).toBe(true);
    });

    it("returns a failed validation for malformed payloads instead of throwing", () => {
      const result = validateStage5(null as never);
      expect(result.passed).toBe(false);
      expect(result.score).toBe(0);
    });
  });

  describe("TanStack Start submitStageServerFn integration", () => {
    it("rejects invalid stage IDs", async () => {
      const { executeStageSubmission } = await import("../server/submissions.server");
      await expect(
        executeStageSubmission({
          stageId: 99,
          payload: {},
        }),
      ).rejects.toThrow(/Invalid stageId/);
    });

    it("evaluates Stage 1 via server function handler", async () => {
      const { executeStageSubmission } = await import("../server/submissions.server");
      const res = await executeStageSubmission({
        stageId: 1,
        payload: STAGE1_STRONG,
      });

      expect(res.success).toBe(true);
      expect(res.score).toBe(100);
      expect(res.passed).toBe(true);
      expect(res.completedStages).toContain(1);
    });
  });

  describe("Helpers", () => {
    it("rejects filler and accepts real sentences", () => {
      expect(isMeaningfulText("asdf asdf asdf asdf asdf asdf asdf", 20)).toBe(false);
      expect(isMeaningfulText("xxxxxxxxxxxxxxxxxxxxxxxxxx", 20)).toBe(false);
      expect(
        isMeaningfulText("Request the partner transfer logs for the incident window.", 20),
      ).toBe(true);
    });

    it("normalizes Supabase URLs copied from the REST section", () => {
      expect(normalizeSupabaseUrl("https://abc.supabase.co/rest/v1/")).toBe(
        "https://abc.supabase.co",
      );
      expect(normalizeSupabaseUrl(" https://abc.supabase.co/ ")).toBe("https://abc.supabase.co");
      expect(normalizeSupabaseUrl(undefined)).toBe("");
    });
  });
});

describe("intent overclaim check", () => {
  it("flags intent stated as fact and ignores hedged or denied intent", async () => {
    const { assertsUnprovenIntent } = await import("../server/text-quality");
    expect(assertsUnprovenIntent("She clearly took the roadmap herself for personal gain.")).toBe(
      true,
    );
    expect(assertsUnprovenIntent("Mira deliberately widened the regex.")).toBe(true);
    expect(assertsUnprovenIntent("There is no evidence anyone acted deliberately.")).toBe(false);
    expect(assertsUnprovenIntent("Whether Mira acted on purpose is unknown.")).toBe(false);
    expect(assertsUnprovenIntent("The v17 change may have been an honest mistake.")).toBe(false);
  });
});
