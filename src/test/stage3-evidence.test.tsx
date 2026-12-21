import { describe, expect, it } from "vitest";
import {
  STAGE3_ARTIFACTS,
  INVESTIGATIVE_CLAIMS,
  COMMON_HASHES,
  VERDICT_FINDINGS,
  VERDICT_LIMITATIONS,
  VERDICT_NEXT_STEPS,
} from "../lib/stage3-evidence";
import { STAGE3_KEY } from "../server/answer-keys";

describe("Stage 3 — Evidence Analysis & Lab Corpus Integrity", () => {
  it("provides at least 12 interconnected artifacts", () => {
    expect(STAGE3_ARTIFACTS.length).toBeGreaterThanOrEqual(12);
    expect(STAGE3_ARTIFACTS.length).toBe(14);
  });

  it("ensures every artifact contains valid metadata, provenance and forensic explanations", () => {
    const ids = new Set<string>();

    for (const art of STAGE3_ARTIFACTS) {
      expect(art.id).toMatch(/^ART-[A-Z]{3}-\d{3}$/);
      expect(art.title.length).toBeGreaterThan(10);
      expect(art.filename.length).toBeGreaterThan(3);
      expect(art.source.length).toBeGreaterThan(5);
      expect(art.timestamp.length).toBeGreaterThan(4);
      expect(art.provenanceSummary.length).toBeGreaterThan(20);
      expect(art.technicalDetails.length).toBeGreaterThan(30);
      expect(art.tags.length).toBeGreaterThanOrEqual(2);
      expect(["original", "working_copy", "incomplete", "unrelated"]).toContain(
        STAGE3_KEY.classifications[art.id as keyof typeof STAGE3_KEY.classifications],
      );

      // Unique IDs
      expect(ids.has(art.id)).toBe(false);
      ids.add(art.id);
    }
  });

  it("verifies cryptographic hash consistency for byte-identical artifacts", () => {
    const primaryAcq = STAGE3_ARTIFACTS.find((a) => a.id === "ART-ACQ-301")!;
    const workerManifest = STAGE3_ARTIFACTS.find((a) => a.id === "ART-EXP-302")!;
    const independentVerify = STAGE3_ARTIFACTS.find((a) => a.id === "ART-VER-307")!;

    expect(primaryAcq).toBeDefined();
    expect(workerManifest).toBeDefined();
    expect(independentVerify).toBeDefined();

    // Primary image matches COMMON_HASHES.STAGED_PACKAGE exactly
    expect(primaryAcq.sha256Digest).toBe(COMMON_HASHES.STAGED_PACKAGE);
    expect(independentVerify.sha256Digest).toBe(COMMON_HASHES.STAGED_PACKAGE);

    // Byte size of primary acquisition
    expect(primaryAcq.sizeBytes).toBe(4418240);
    expect(independentVerify.sizeBytes).toBe(128);
  });

  it("verifies hash and size discrepancies between working copy and original are realistic", () => {
    const primaryAcq = STAGE3_ARTIFACTS.find((a) => a.id === "ART-ACQ-301")!;
    const workingCopy = STAGE3_ARTIFACTS.find((a) => a.id === "ART-WRK-304")!;

    expect(primaryAcq.sha256Digest).not.toBe(workingCopy.sha256Digest);
    expect(workingCopy.sizeBytes).toBe(primaryAcq.sizeBytes! + 72); // Exactly 72 bytes pax headers
    expect(STAGE3_KEY.classifications["ART-WRK-304"]).toBe("working_copy");
  });

  it("verifies decoy file with duplicate filename has completely different bytes and size", () => {
    const primaryAcq = STAGE3_ARTIFACTS.find((a) => a.id === "ART-ACQ-301")!;
    const decoy = STAGE3_ARTIFACTS.find((a) => a.id === "ART-DUP-305")!;

    expect(decoy.filename).toBe(primaryAcq.filename); // Identical filename 'pkg-8842.tar.gz'
    expect(decoy.sha256Digest).not.toBe(primaryAcq.sha256Digest);
    expect(decoy.sizeBytes).toBe(1248512); // 1.2 MB vs 4.4 MB
    expect(STAGE3_KEY.classifications["ART-DUP-305"]).toBe("unrelated");
  });

  it("verifies clock offset metadata in network collector log", () => {
    const log = STAGE3_ARTIFACTS.find((a) => a.id === "ART-LOG-306")!;
    expect(log).toBeDefined();
    expect(log.technicalDetails).toContain("-120.400s");
    expect(log.technicalDetails).toContain("09:39:41.4 UTC");
  });

  it("keeps the claim statuses on the server and offers every claim to the player", () => {
    expect(INVESTIGATIVE_CLAIMS.map((claim) => claim.id)).toEqual([
      "CLAIM-1",
      "CLAIM-2",
      "CLAIM-3",
      "CLAIM-4",
    ]);
    expect(STAGE3_KEY.claimStatuses).toEqual({
      "CLAIM-1": "supported",
      "CLAIM-2": "contradicted",
      "CLAIM-3": "supported",
      "CLAIM-4": "unresolved",
    });
    for (const claim of INVESTIGATIVE_CLAIMS) {
      expect(claim).not.toHaveProperty("expectedStatus");
      expect(claim).not.toHaveProperty("keyArtifactIds");
    }
  });

  it("offers the correct verdict options without marking them in the client data", () => {
    const finding = VERDICT_FINDINGS.find((option) => option.id === STAGE3_KEY.findingId);
    const limitation = VERDICT_LIMITATIONS.find((option) => option.id === STAGE3_KEY.limitationId);
    const step = VERDICT_NEXT_STEPS.find((option) => option.id === STAGE3_KEY.nextStepId);

    expect(finding?.label).toContain("external delivery remains unproven");
    expect(limitation).toBeDefined();
    expect(step?.label).toContain("external partner recipient access logs");

    for (const option of [...VERDICT_FINDINGS, ...VERDICT_LIMITATIONS, ...VERDICT_NEXT_STEPS]) {
      expect(option).not.toHaveProperty("isOptimal");
    }
    for (const artifact of STAGE3_ARTIFACTS) {
      expect(artifact).not.toHaveProperty("expectedClassification");
    }
  });
});
