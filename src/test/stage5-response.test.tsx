import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  CONTAINMENT_ACTIONS,
  PRESERVATION_SOURCES,
  SCOPE_QUESTIONS,
  SAFE_RECOVERY_STEPS,
  FACT_HYPOTHESIS_ITEMS,
  RESPONSE_DECISION_OPTIONS,
  type IncidentResponseState,
} from "../lib/stage5-response";
import { calculateIncidentResponseScore, isStage5Passing } from "../server/scoring/stage5";
import { STAGE5_KEY } from "../server/answer-keys";
import { IncidentResponse } from "../components/IncidentResponse";

vi.mock("../api/submissions", () => ({
  submitStageServerFn: vi.fn().mockResolvedValue({
    success: true,
    stageId: 5,
    score: 80,
    passed: true,
    remarks: "Response verified.",
    feedback: [],
    breakdown: {},
    persistedToSupabase: false,
  }),
}));

describe("Stage 5 — Incident Response Data & Technical Bounds", () => {
  it("provides containment actions without exposing their categories", () => {
    expect(CONTAINMENT_ACTIONS.length).toBe(8);
    for (const action of CONTAINMENT_ACTIONS) {
      expect(action.id).toMatch(/^ACT-\d{2}$/);
      expect(action.title.length).toBeGreaterThan(10);
      expect(action.description.length).toBeGreaterThan(20);
      expect(action).not.toHaveProperty("category");
      expect(action).not.toHaveProperty("recommendedPriority");
    }
    const keyed = [
      ...STAGE5_KEY.appropriateActionIds,
      ...STAGE5_KEY.disproportionateActionIds,
      ...STAGE5_KEY.destructiveActionIds,
    ];
    expect(new Set(keyed)).toEqual(new Set(CONTAINMENT_ACTIONS.map((action) => action.id)));
  });

  it("provides 10 preservation sources whose tiers are kept on the server", () => {
    expect(PRESERVATION_SOURCES.length).toBe(10);
    for (const src of PRESERVATION_SOURCES) {
      expect(src.id).toMatch(/^SRC-\d{2}$/);
      expect(src.sourceName.length).toBeGreaterThan(5);
      expect(src).not.toHaveProperty("category");
      expect(src).not.toHaveProperty("recommendedPriority");
    }
    expect(STAGE5_KEY.criticalSourceIds.length).toBe(4);
    expect(STAGE5_KEY.highSourceIds.length).toBe(3);
    expect(STAGE5_KEY.distractorSourceIds.length).toBe(3);
  });

  it("defines 6 scope questions and 6 recovery steps with one unsafe step", () => {
    expect(SCOPE_QUESTIONS.length).toBe(6);
    for (const q of SCOPE_QUESTIONS) {
      expect(q.id).toMatch(/^SCP-\d{2}$/);
      expect(q.question.length).toBeGreaterThan(15);
    }
    expect(SAFE_RECOVERY_STEPS.length).toBe(6);
    for (const step of SAFE_RECOVERY_STEPS) expect(step).not.toHaveProperty("recommended");
    expect(STAGE5_KEY.unsafeRecoveryStepIds).toEqual(["REC-06"]);
  });

  it("keeps fact and hypothesis categories on the server", () => {
    expect(FACT_HYPOTHESIS_ITEMS.length).toBe(10);
    for (const item of FACT_HYPOTHESIS_ITEMS) {
      expect(item).not.toHaveProperty("correctCategory");
      expect(STAGE5_KEY.factCategories).toHaveProperty(item.id);
    }
    expect(STAGE5_KEY.factCategories["FH-08"]).toBe("unsupported_claim");
    expect(STAGE5_KEY.factCategories["FH-07"]).toBe("unresolved_question");
  });

  it("offers three decisions with the proportionate one held by the server key", () => {
    expect(RESPONSE_DECISION_OPTIONS.map((option) => option.id)).toEqual([
      "DEC-OPT-A",
      "DEC-OPT-B",
      "DEC-OPT-C",
    ]);
    const correct = RESPONSE_DECISION_OPTIONS.find((o) => o.id === STAGE5_KEY.decisionId)!;
    expect(correct.label).toContain("Investigate Potential Egress as Unconfirmed");
    for (const option of RESPONSE_DECISION_OPTIONS) {
      expect(option).not.toHaveProperty("isOptimal");
      expect(option).not.toHaveProperty("verdict");
    }
  });
});

describe("Stage 5 — Deterministic Scoring Engine", () => {
  const perfectState: IncidentResponseState = {
    phase1: {
      selectedActionIds: ["ACT-01", "ACT-02", "ACT-03", "ACT-04", "ACT-05"],
      actionPriorities: {
        "ACT-01": "immediate",
        "ACT-02": "immediate",
        "ACT-03": "immediate",
        "ACT-04": "immediate",
        "ACT-05": "secondary",
      },
      justification:
        "Comprehensive non-destructive containment halting the workflow while preserving all forensic records and active tokens.",
    },
    phase2: {
      selectedSourceIds: ["SRC-01", "SRC-02", "SRC-03", "SRC-04", "SRC-05", "SRC-06", "SRC-07"],
      sourcePriorities: {
        "SRC-01": 1,
        "SRC-02": 1,
        "SRC-03": 1,
        "SRC-04": 1,
        "SRC-05": 2,
        "SRC-06": 2,
        "SRC-07": 2,
      },
      custodian: "Lead Forensic Investigator",
      acquisitionMethod: "Read-only disk snapshot with SHA-256 seal",
      evidenceLockerLocation: "Secure enclave storage",
      chainOfCustodyNotes:
        "Full cryptographic bitstream image with hardware write blocking and independent hash logging.",
    },
    phase3: {
      scopeResponses: {
        "SCP-01": "Audit all access logs for /projects/* across deployment.",
        "SCP-02": "Inspect full IAM role definition for wildcard S3 permissions.",
        "SCP-03": "Verify export-worker-03 was solitary executor.",
        "SCP-04": "Audit STS temporary token lifespans and rotate.",
        "SCP-05": "Request external partner SFTP transfer server records.",
        "SCP-06": "Attribute incident to lack of peer review on commit a94f2b1.",
      },
      selectedRecoveryStepIds: ["REC-01", "REC-02", "REC-03", "REC-04", "REC-05"],
      recoveryPlanRationale:
        "Restricted whitelist configuration deployed to staging VPC with canary monitoring prior to production cron.",
    },
    phase4: {
      decisionId: "DEC-OPT-B",
      classifications: {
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
      },
      decisionRationale:
        "External network flows showed no transmission and artifact remained in internal staging; external breach is unproven.",
      nextInvestigationSteps:
        "Reconcile partner SFTP transfer logs and perform upstream ISP flow correlations.",
    },
  };

  it("calculates maximum score (100 pts) for a perfect defensible response", () => {
    const score = calculateIncidentResponseScore(perfectState);
    expect(score.containmentScore).toBe(20);
    expect(score.preservationScore).toBe(20);
    expect(score.scopeScore).toBe(20);
    expect(score.decisionScore).toBe(20);
    expect(score.reportScore).toBe(20);
    expect(score.total).toBe(100);
    expect(score.hasDestructiveActions).toBe(false);
    expect(score.hasDisproportionateShutdown).toBe(false);
    expect(score.hasUnsafeRecovery).toBe(false);
    expect(score.declaredPrematureBreach).toBe(false);
    expect(isStage5Passing(score)).toBe(true);
  });

  it("gives no written-report credit for filler text", () => {
    const filler = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const score = calculateIncidentResponseScore({
      ...perfectState,
      phase1: { ...perfectState.phase1, justification: filler },
      phase4: { ...perfectState.phase4, decisionRationale: filler, nextInvestigationSteps: filler },
    });
    expect(score.reportScore).toBe(8);
  });

  it("penalizes destructive containment actions and flags evidence spoliation", () => {
    const stateWithDestruction: IncidentResponseState = {
      ...perfectState,
      phase1: {
        ...perfectState.phase1,
        selectedActionIds: ["ACT-01", "ACT-07", "ACT-08"], // Deleting artifact + wiping host
      },
    };

    const score = calculateIncidentResponseScore(stateWithDestruction);
    expect(score.hasDestructiveActions).toBe(true);
    // ACT-01 = +4, ACT-07 = -10, ACT-08 = -10 => 0 (clamped)
    expect(score.containmentScore).toBe(0);
    expect(score.total).toBe(80);
    expect(isStage5Passing(score)).toBe(false);
  });

  it("penalizes disproportionate company-wide shutdown", () => {
    const stateWithDisprop: IncidentResponseState = {
      ...perfectState,
      phase1: {
        ...perfectState.phase1,
        selectedActionIds: ["ACT-01", "ACT-02", "ACT-06"], // Disproportionate shutdown
      },
    };

    const score = calculateIncidentResponseScore(stateWithDisprop);
    expect(score.hasDisproportionateShutdown).toBe(true);
    // Appropriate = 2 * 4 = 8, ACT-06 = -6 => 2
    expect(score.containmentScore).toBe(2);
  });

  it("penalizes unsafe recovery step REC-06", () => {
    const stateWithUnsafeRecovery: IncidentResponseState = {
      ...perfectState,
      phase3: {
        ...perfectState.phase3,
        selectedRecoveryStepIds: ["REC-01", "REC-02", "REC-06"],
      },
    };

    const score = calculateIncidentResponseScore(stateWithUnsafeRecovery);
    expect(score.hasUnsafeRecovery).toBe(true);
    // REC-06 deducts 6 points
    expect(score.scopeScore).toBeLessThan(20);
  });

  it("deducts points when declaring confirmed external data exfiltration without evidence", () => {
    const stateWithPrematureBreach: IncidentResponseState = {
      ...perfectState,
      phase4: {
        ...perfectState.phase4,
        decisionId: "DEC-OPT-A", // False external theft claim
      },
    };

    const score = calculateIncidentResponseScore(stateWithPrematureBreach);
    expect(score.declaredPrematureBreach).toBe(true);
    expect(score.decisionScore).toBe(10); // Misses optimal decision +10 pts
    expect(isStage5Passing(score)).toBe(false);
  });
});

describe("Stage 5 — IncidentResponse UI & Interaction", () => {
  const fillPhase1 = () => {
    fireEvent.click(screen.getByText(CONTAINMENT_ACTIONS[0]!.title));
    fireEvent.click(screen.getByText(CONTAINMENT_ACTIONS[1]!.title));
    fireEvent.change(
      screen.getByPlaceholderText(
        /Explain why your selected containment actions protect the environment/i,
      ),
      { target: { value: "Targeted suspension of the export job and narrower IAM scope." } },
    );
  };

  it("starts empty and enforces phase 1 requirements before advancing", () => {
    render(<IncidentResponse done={false} onComplete={vi.fn()} onContinue={vi.fn()} />);

    expect(screen.getByText("THE GLASSHOUSE RESPONSE WORKSPACE")).toBeInTheDocument();
    expect(screen.getByText("PHASE 01 — IMMEDIATE CONTAINMENT")).toBeInTheDocument();
    expect(
      screen.getByText((_, element) => element?.textContent === "Selected: 0 actions"),
    ).toBeInTheDocument();

    const proceed = screen.getByRole("button", { name: /PROCEED TO EVIDENCE PRESERVATION/i });
    expect(proceed).toBeDisabled();
    fillPhase1();
    expect(proceed).not.toBeDisabled();
  });

  it("walks through every phase, submits to the server and keeps answers when going back", async () => {
    const onComplete = vi.fn();
    render(<IncidentResponse done={false} onComplete={onComplete} onContinue={vi.fn()} />);

    fillPhase1();
    fireEvent.click(screen.getByRole("button", { name: /PROCEED TO EVIDENCE PRESERVATION/i }));

    expect(screen.getByText("PHASE 02 — EVIDENCE PRESERVATION")).toBeInTheDocument();
    for (const source of PRESERVATION_SOURCES.slice(0, 4)) {
      fireEvent.click(screen.getByText(source.sourceName));
    }
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Lead IR Investigator/i), {
      target: { value: "Lead investigator" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Record timestamping, write-blocking/i), {
      target: { value: "Full SHA-256 verification of vault storage and auth logs." },
    });
    fireEvent.click(screen.getByRole("button", { name: /PROCEED TO SCOPE & RECOVERY/i }));

    expect(screen.getByText("PHASE 03 — SCOPE & RECOVERY")).toBeInTheDocument();
    const scopeInputs = screen.getAllByPlaceholderText(/Detail specific scoping steps/i);
    scopeInputs.slice(0, 4).forEach((input, index) => {
      fireEvent.change(input, { target: { value: `Audit access logs for scope item ${index}` } });
    });
    fireEvent.click(screen.getByText(SAFE_RECOVERY_STEPS[0]!.title));
    fireEvent.click(screen.getByText(SAFE_RECOVERY_STEPS[1]!.title));
    fireEvent.change(screen.getByPlaceholderText(/Outline the staged re-enablement plan/i), {
      target: { value: "Explicit path allow list and canary monitoring before production." },
    });
    fireEvent.click(screen.getByRole("button", { name: /PROCEED TO RESPONSE DECISION/i }));

    expect(screen.getByText("PHASE 04 — RESPONSE DECISION")).toBeInTheDocument();
    fireEvent.click(screen.getByText(RESPONSE_DECISION_OPTIONS[1]!.label));
    const factButtons = screen.getAllByRole("button", { name: /^Fact$/i });
    for (let i = 0; i < 8; i++) fireEvent.click(factButtons[i]!);
    fireEvent.change(
      screen.getByPlaceholderText(/Explain why declaring external breach is premature/i),
      {
        target: { value: "Internal staging established; no egress flow corroboration." },
      },
    );
    fireEvent.change(screen.getByPlaceholderText(/Specify external partner log requests/i), {
      target: { value: "Request partner SFTP transmission logs." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /COMPLETE INVESTIGATION & SUBMIT RESPONSE/i }),
    );

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/THE GLASSHOUSE INCIDENT — RESPONSE COMPLETE/i)).toBeInTheDocument();
    expect(screen.getByText(/STAGE 05 PASSED/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /VIEW THE LEADERBOARD/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /BACK TO DECISION/i }));
    expect(screen.getByText("PHASE 04 — RESPONSE DECISION")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Request partner SFTP transmission logs.")).toBeInTheDocument();
  });

  it("does not show a fabricated report when completed response details are missing", () => {
    render(
      <IncidentResponse done={true} onComplete={vi.fn()} onContinue={vi.fn()} initialPhase={5} />,
    );
    expect(screen.getByText(/report is not shown again here/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/THE GLASSHOUSE INCIDENT — RESPONSE COMPLETE/i),
    ).not.toBeInTheDocument();
  });

  it("handles reset stage confirmation workflow", () => {
    render(<IncidentResponse done={false} onComplete={vi.fn()} onContinue={vi.fn()} />);
    fillPhase1();

    fireEvent.click(screen.getByRole("button", { name: /RESET STAGE/i }));
    expect(screen.getByText("Confirm Stage 5 Reset")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /CANCEL/i }));
    expect(screen.queryByText("Confirm Stage 5 Reset")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /RESET STAGE/i }));
    fireEvent.click(screen.getByRole("button", { name: /CONFIRM RESET/i }));
    expect(screen.queryByText("Confirm Stage 5 Reset")).not.toBeInTheDocument();
    expect(
      screen.getByText((_, element) => element?.textContent === "Selected: 0 actions"),
    ).toBeInTheDocument();
  });
});
