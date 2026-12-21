import { describe, expect, it } from "vitest";
import {
  WITNESS_PROFILES,
  CASE_WALL_CLAIMS,
  CONFERENCE_ACCOUNTS,
  CONFERENCE_UNRESOLVED,
  CONFERENCE_EXPLAINED_CONTRADICTIONS,
  CONFERENCE_NEXT_INQUIRIES,
} from "../lib/stage4-witnesses";
import { STAGE4_KEY } from "../server/answer-keys";

describe("Stage 4 — Witness Investigation Data & Logic Integrity", () => {
  it("provides exactly four fictional witnesses with distinct roles", () => {
    expect(WITNESS_PROFILES.length).toBe(4);
    const witnessIds = WITNESS_PROFILES.map((w) => w.id);
    expect(witnessIds).toContain("WIT-MV"); // Mira Vance
    expect(witnessIds).toContain("WIT-ER"); // Elena Rostova
    expect(witnessIds).toContain("WIT-JP"); // Jonah Pike
    expect(witnessIds).toContain("WIT-RS"); // Ravi Sen
  });

  it("ensures each witness has at least six interview statements", () => {
    const allStatementIds = new Set<string>();

    for (const witness of WITNESS_PROFILES) {
      expect(witness.name).toBeTruthy();
      expect(witness.role).toBeTruthy();
      expect(witness.department).toBeTruthy();
      expect(witness.clearanceLevel).toBeTruthy();
      expect(witness.scopeOfKnowledge.length).toBeGreaterThanOrEqual(2);
      expect(witness.statements.length).toBeGreaterThanOrEqual(6);

      for (const stmt of witness.statements) {
        expect(stmt.id).toMatch(/^ST-[A-Z]{2}-\d{2}$/);
        expect(stmt.timestamp).toBeTruthy();
        expect(stmt.topic).toBeTruthy();
        expect(stmt.question.length).toBeGreaterThan(15);
        expect(stmt.answer.length).toBeGreaterThan(20);
        expect(stmt.linkedEvidenceIds.length).toBeGreaterThanOrEqual(1);
        expect(stmt).not.toHaveProperty("evidentiaryStatus");
        expect(stmt).not.toHaveProperty("forensicNote");

        // Unique IDs
        expect(allStatementIds.has(stmt.id)).toBe(false);
        allStatementIds.add(stmt.id);
      }
    }

    expect(allStatementIds.size).toBe(24);
  });

  it("includes six case wall claims whose statuses are kept on the server", () => {
    expect(CASE_WALL_CLAIMS.map((claim) => claim.id)).toEqual([
      "CW-01",
      "CW-02",
      "CW-03",
      "CW-04",
      "CW-05",
      "CW-06",
    ]);
    for (const claim of CASE_WALL_CLAIMS) {
      expect(claim).not.toHaveProperty("expectedStatus");
      expect(claim).not.toHaveProperty("keyEvidenceIds");
      expect(STAGE4_KEY.claimStatuses).toHaveProperty(claim.id);
    }
    expect(STAGE4_KEY.claimStatuses["CW-02"]).toBe("contradicted");
    expect(STAGE4_KEY.claimStatuses["CW-06"]).toBe("unverified");
    expect(STAGE4_KEY.claimEvidence["CW-03"]).toContain("ART-PRX-312");
  });

  it("links witness statements to the records that test them", () => {
    const pike = WITNESS_PROFILES.find((w) => w.id === "WIT-JP")!;
    expect(pike.statements.find((s) => s.id === "ST-JP-06")?.linkedEvidenceIds).toContain(
      "ART-PRX-312",
    );
    const elena = WITNESS_PROFILES.find((w) => w.id === "WIT-ER")!;
    expect(elena.statements.find((s) => s.id === "ST-ER-01")?.linkedEvidenceIds).toContain(
      "DOC-WEB-205",
    );
  });

  it("offers each correct conference option without marking it in the client data", () => {
    const groups = [
      [CONFERENCE_ACCOUNTS, STAGE4_KEY.accountId],
      [CONFERENCE_UNRESOLVED, STAGE4_KEY.unresolvedId],
      [CONFERENCE_EXPLAINED_CONTRADICTIONS, STAGE4_KEY.explainedId],
      [CONFERENCE_NEXT_INQUIRIES, STAGE4_KEY.inquiryId],
    ] as const;
    for (const [options, correctId] of groups) {
      expect(options.length).toBeGreaterThanOrEqual(3);
      expect(options.some((option) => option.id === correctId)).toBe(true);
      for (const option of options) expect(option).not.toHaveProperty("isOptimal");
    }
    expect(
      CONFERENCE_EXPLAINED_CONTRADICTIONS.find((option) => option.id === STAGE4_KEY.explainedId)
        ?.label,
    ).toContain("NTP clock skew");
  });
});
