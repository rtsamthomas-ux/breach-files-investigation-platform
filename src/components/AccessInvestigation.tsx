import { useMemo, useState, type ComponentType } from "react";
import { describeSubmission, needsChars } from "../lib/stage-result";
import {
  KeyRound,
  Search,
  Bookmark,
  BookmarkCheck,
  Filter,
  Clock3,
  AlertTriangle,
  Send,
  RotateCcw,
  ClipboardList,
  CheckCircle2,
  ChevronRight,
  FileSearch,
} from "lucide-react";
import {
  type AccessCategory,
  type AccessRecord,
  ACCESS_CATEGORIES,
  ACCESS_EVIDENCE,
} from "../lib/stage2-evidence";
import { submitStageServerFn } from "../api/submissions";
import {
  ContinueButton,
  MissingRequirements,
  StageResultPanel,
  type StageCompleteHandler,
  type StageResult,
} from "./StageResultPanel";

type Icon = ComponentType<{ className?: string }>;

const STAGE2_FINDINGS = [
  "Mira Vance's Config v17 change gave her own account read access to the vault, and the roadmap was retrieved under her identity during the 09:41 SSH session.",
  "The svc-exportbridge credentials were stolen and replayed from outside NovaCorp, so the access only looks automated but was driven by an external attacker.",
  "svc-exportbridge accessed the roadmap via a legitimate automated STS token and overprivileged inherited permissions triggered by Config v17; external delivery and human motive remain unestablished.",
  "The authorization engine denied the request; the alert fired on a blocked read and the roadmap was never retrieved from the vault.",
];

const CATEGORY_COLORS: Record<AccessCategory, string> = {
  IAM: "border-indigo-500/40 text-indigo-400 bg-indigo-500/10",
  AUTH: "border-amber-500/40 text-amber-400 bg-amber-500/10",
  CONFIG: "border-cyan-500/40 text-cyan-400 bg-cyan-500/10",
  ACCESS: "border-emerald-500/40 text-emerald-400 bg-emerald-500/10",
  AUDIT: "border-rose-500/40 text-rose-400 bg-rose-500/10",
};

export function AccessInvestigation({
  done,
  authToken,
  onComplete,
  onContinue,
}: {
  done: boolean;
  authToken?: string | undefined;
  onComplete: StageCompleteHandler;
  onContinue: () => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<(typeof ACCESS_CATEGORIES)[number]>("ALL");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState("IAM-POL-201");
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false);
  const [timelineIds, setTimelineIds] = useState<string[]>([]);

  // Report Form state
  const [finding, setFinding] = useState("");
  const [evidenceIds, setEvidenceIds] = useState("");
  const [establishedVsUnknown, setEstablishedVsUnknown] = useState("");
  const [alternative, setAlternative] = useState("");
  const [nextEvidence, setNextEvidence] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [result, setResult] = useState<StageResult | null>(null);

  const selectedRecord =
    ACCESS_EVIDENCE.find((record) => record.id === selectedId) ?? ACCESS_EVIDENCE[0]!;

  const filteredEvidence = useMemo(() => {
    const query = search.trim().toLowerCase();

    return ACCESS_EVIDENCE.filter((record) => {
      const matchesCategory = category === "ALL" || record.category === category;
      const matchesBookmark = !showBookmarkedOnly || bookmarks.includes(record.id);
      const searchable = [
        record.id,
        record.time,
        record.category,
        record.source,
        record.title,
        record.summary,
        record.detail,
        ...record.tags,
      ]
        .join(" ")
        .toLowerCase();

      return matchesCategory && matchesBookmark && (!query || searchable.includes(query));
    });
  }, [search, category, bookmarks, showBookmarkedOnly]);

  const timelineRecords = timelineIds
    .map((id) => ACCESS_EVIDENCE.find((record) => record.id === id))
    .filter((record): record is AccessRecord => Boolean(record))
    .sort((a, b) => a.time.localeCompare(b.time));

  const reportComplete =
    finding.trim().length > 0 &&
    evidenceIds.trim().length > 0 &&
    establishedVsUnknown.trim().length >= 40 &&
    alternative.trim().length >= 30 &&
    nextEvidence.trim().length >= 30 &&
    reasoning.trim().length >= 50;

  const toggleBookmark = (id: string) => {
    setBookmarks((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id],
    );
  };

  const toggleTimeline = (id: string) => {
    setTimelineIds((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id],
    );
  };

  const resetReport = () => {
    setFinding("");
    setEvidenceIds("");
    setEstablishedVsUnknown("");
    setAlternative("");
    setNextEvidence("");
    setReasoning("");
    setSubmitted(false);
    setSubmissionMessage("");
    setResult(null);
  };

  const timelineAsEvidence = () => {
    const merged = [
      ...new Set([
        ...evidenceIds
          .split(/[\s,;]+/)
          .map((id) => id.trim().toUpperCase())
          .filter(Boolean),
        ...timelineIds,
      ]),
    ];
    setEvidenceIds(merged.join(", "));
  };

  const submitReport = async () => {
    if (!reportComplete || submitting) return;
    setSubmitting(true);
    setSubmissionMessage("");
    try {
      const response = await submitStageServerFn({
        data: {
          stageId: 2,
          authToken,
          payload: {
            finding,
            evidenceIds,
            timelineIds,
            establishedVsUnknown,
            alternative,
            nextEvidence,
            reasoning,
          },
        },
      });
      setResult(response);
      setSubmissionMessage(describeSubmission(response));
      const passed = response.success && response.passed;
      setSubmitted(passed);
      if (passed) onComplete(response.completedStages);
    } catch {
      setSubmissionMessage("The server could not check your report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stage Briefing Panel */}
      <AccessPanel title="Stage 02 - Access Investigation" icon={KeyRound}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Investigate how the overprivileged service identity{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-primary">
                svc-exportbridge
              </code>{" "}
              was able to access the restricted Glasshouse roadmap. Distinguish automated
              service-account activity from human user logins, correlate authentication and
              authorization events, identify governance oversights, and determine what the available
              evidence does and does not establish.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px] tracking-widest">
              <span className="border border-primary/40 px-2 py-1 text-primary">CASE BF-007</span>
              <span className="border border-border px-2 py-1 text-muted-foreground">
                15 ACCESS RECORDS
              </span>
              <span className="border border-indigo-500/40 px-2 py-1 text-indigo-400">
                IAM & AUTH AUDIT
              </span>
              <span className="border border-warning/40 px-2 py-1 text-warning">
                INVESTIGATOR MODE
              </span>
            </div>
          </div>
          <div className="min-w-32 border border-border bg-background p-3">
            <div className="font-mono text-[11px] tracking-widest text-muted-foreground">
              BOOKMARKED
            </div>
            <div className="mt-1 font-mono text-2xl text-primary">
              {bookmarks.length}
              <span className="text-sm text-muted-foreground"> / 15</span>
            </div>
          </div>
        </div>
      </AccessPanel>

      {/* Main Investigation Workspace: Left Evidence Vault, Right Record & Timeline */}
      <div className="grid items-start gap-5 lg:grid-cols-[1.05fr_1fr]">
        {/* Evidence Vault */}
        <AccessPanel title="Access Evidence Vault" icon={FileSearch}>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search IDs, principals, roles, URIs, hashes, keywords..."
                className="w-full border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ACCESS_CATEGORIES.map((item) => (
                <button
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`border px-2.5 py-1.5 font-mono text-[11px] tracking-wider transition-colors ${
                    category === item
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/50"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowBookmarkedOnly((value) => !value)}
              className={`flex items-center gap-2 border px-3 py-2 font-mono text-[11px] tracking-wider transition-colors ${
                showBookmarkedOnly
                  ? "border-primary text-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              <Filter className="h-3 w-3" />
              {showBookmarkedOnly ? "SHOW ALL RECORDS" : "BOOKMARKS ONLY"}
            </button>

            <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
              <span>{filteredEvidence.length} RECORDS MATCH</span>
              <span>UTC / TAMPER-VERIFIED LOGS</span>
            </div>

            <div className="max-h-[530px] space-y-2 overflow-y-auto pr-1">
              {filteredEvidence.map((record) => (
                <div
                  key={record.id}
                  className={`border transition-colors ${
                    selectedId === record.id
                      ? "border-primary bg-primary/5"
                      : "border-border bg-background hover:border-primary/50"
                  }`}
                >
                  <button onClick={() => setSelectedId(record.id)} className="w-full p-3 text-left">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {record.id}
                          </span>
                          <span
                            className={`border px-1.5 py-0.5 font-mono text-[10px] ${
                              CATEGORY_COLORS[record.category]
                            }`}
                          >
                            {record.category}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {record.time} UTC
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold">{record.title}</div>
                        <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {record.summary}
                        </div>
                      </div>
                      {bookmarks.includes(record.id) && (
                        <BookmarkCheck className="h-4 w-4 shrink-0 text-primary" />
                      )}
                    </div>
                  </button>
                </div>
              ))}

              {filteredEvidence.length === 0 && (
                <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No access records match those filters.
                </div>
              )}
            </div>
          </div>
        </AccessPanel>

        {/* Right Side: Record Detail & Timeline */}
        <div className="space-y-5">
          <AccessPanel title="Record Inspection" icon={Search}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-xs text-primary">{selectedRecord.id}</div>
                <h3 className="mt-1 text-base font-semibold">{selectedRecord.title}</h3>
              </div>
              <button
                onClick={() => toggleBookmark(selectedRecord.id)}
                className="flex items-center gap-2 border border-border px-3 py-2 font-mono text-[11px] tracking-wider transition-colors hover:border-primary"
              >
                {bookmarks.includes(selectedRecord.id) ? (
                  <BookmarkCheck className="h-4 w-4 text-primary" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
                {bookmarks.includes(selectedRecord.id) ? "BOOKMARKED" : "BOOKMARK"}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-px border border-border bg-border">
              <AccessMetadata label="Timestamp" value={`${selectedRecord.time} UTC`} />
              <AccessMetadata label="Category" value={selectedRecord.category} />
              <div className="col-span-2 bg-background p-3">
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Source System / Host
                </div>
                <div className="mt-1 font-mono text-xs">{selectedRecord.source}</div>
              </div>
            </div>

            <div className="mt-4">
              <div className="font-mono text-[11px] tracking-widest text-muted-foreground">
                FORENSIC RECORD DETAIL
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {selectedRecord.detail}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {selectedRecord.tags.map((tag) => (
                <span
                  key={tag}
                  className="border border-border px-2 py-1 font-mono text-[10px] text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>

            <button
              onClick={() => toggleTimeline(selectedRecord.id)}
              className={`mt-4 flex w-full items-center justify-center gap-2 border px-3 py-2.5 font-mono text-xs tracking-wider transition-colors ${
                timelineIds.includes(selectedRecord.id)
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary hover:text-primary"
              }`}
            >
              <Clock3 className="h-4 w-4" />
              {timelineIds.includes(selectedRecord.id)
                ? "REMOVE FROM ACCESS TIMELINE"
                : "ADD TO ACCESS TIMELINE"}
            </button>
          </AccessPanel>

          {/* Timeline Reconstruction Panel */}
          <AccessPanel title="Access Timeline Reconstruction" icon={Clock3}>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Assemble the chronological sequence of events demonstrating how identity, token,
              permissions, and configuration intersected to permit access. Separate true causal
              precursors from coincidental background noise.
            </p>

            <div className="mt-4 flex items-center justify-between">
              <span className="font-mono text-[11px] tracking-widest text-muted-foreground">
                RECONSTRUCTED SEQUENCE
              </span>
              <span className="font-mono text-xs text-primary">
                {timelineRecords.length} EVENTS SELECTED
              </span>
            </div>

            {timelineRecords.length > 0 ? (
              <div className="mt-3 space-y-2">
                {timelineRecords.map((record, index) => (
                  <div key={record.id} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-primary/50 font-mono text-[11px] text-primary">
                        {index + 1}
                      </span>
                      {index < timelineRecords.length - 1 && (
                        <span className="h-7 w-px bg-border" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 border border-border bg-background p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-primary">
                          {record.time} UTC - {record.id}
                        </span>
                        <span
                          className={`border px-1 py-0.2 font-mono text-[8px] ${
                            CATEGORY_COLORS[record.category]
                          }`}
                        >
                          {record.category}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold">{record.title}</div>
                    </div>
                    <button
                      onClick={() => toggleTimeline(record.id)}
                      className="p-1 text-muted-foreground transition-colors hover:text-destructive"
                      aria-label={`Remove ${record.id} from timeline`}
                    >
                      <span className="text-xs">X</span>
                    </button>
                  </div>
                ))}
                <button
                  onClick={timelineAsEvidence}
                  className="mt-2 w-full border border-primary/50 px-3 py-2 font-mono text-[11px] tracking-wider text-primary transition-colors hover:bg-primary/10"
                >
                  ADD TIMELINE IDS TO REPORT EVIDENCE
                </button>
              </div>
            ) : (
              <div className="mt-3 border border-dashed border-border p-5 text-center">
                <Clock3 className="mx-auto h-5 w-5 text-muted-foreground" />
                <p className="mt-2 text-xs text-muted-foreground">
                  Inspect records and add relevant chronological access events here.
                </p>
              </div>
            )}
          </AccessPanel>
        </div>
      </div>

      {/* Investigator's Report Panel */}
      <AccessPanel title="Investigator's Report — Access & Identity" icon={ClipboardList}>
        <div className="mb-5 flex items-start gap-3 border border-warning/30 bg-warning/5 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            A defensible forensic conclusion requires rigorous evidence citation, technical
            accuracy, and professional restraint. Distinguish confirmed authentication and
            authorization facts from assumptions about human intent. Do not attribute malice without
            corroborating proof.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Question 01: Primary Finding */}
          <div className="space-y-2 md:col-span-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              01 / Most Defensible Finding About How Access Occurred
            </label>
            <select
              value={finding}
              onChange={(event) => setFinding(event.target.value)}
              className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
            >
              <option value="">Select your conclusion...</option>
              {STAGE2_FINDINGS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {/* Question 02: Evidence IDs */}
          <div className="space-y-2 md:col-span-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              02 / Supporting Evidence IDs
            </label>
            <input
              value={evidenceIds}
              onChange={(event) => setEvidenceIds(event.target.value)}
              placeholder="Example: IAM-POL-201, CFG-AUD-202, ACL-CHK-206, STS-ISS-208, AUTH-EVAL-212, OBJ-RET-213"
              className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">
              Provide the exact evidence IDs that substantiate your finding. Separate IDs with
              commas or spaces.
            </p>
          </div>

          {/* Question 03: Established vs Unknown */}
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              03 / What is Established vs. What Remains Unknown
            </label>
            <textarea
              value={establishedVsUnknown}
              onChange={(event) => setEstablishedVsUnknown(event.target.value)}
              rows={4}
              placeholder="Distinguish strictly what is technically established by the evidence versus what remains unknown or hypothetical (e.g., automated token mechanics vs committer intent; internal object streaming vs external exfiltration)."
              className="w-full resize-y border border-border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">Minimum 40 characters.</p>
          </div>

          {/* Question 04: Alternative Explanation */}
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              04 / Alternative Plausible Explanation
            </label>
            <textarea
              value={alternative}
              onChange={(event) => setAlternative(event.target.value)}
              rows={4}
              placeholder="Formulate an alternative explanation (e.g., routine quarterly maintenance misconfiguration vs intentional insider evasion using a service identity) and explain what facts support or weaken it."
              className="w-full resize-y border border-border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">Minimum 30 characters.</p>
          </div>

          {/* Question 05: Next Evidence Request */}
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              05 / Next Evidence Request & Justification
            </label>
            <textarea
              value={nextEvidence}
              onChange={(event) => setNextEvidence(event.target.value)}
              rows={4}
              placeholder="Specify the exact log, artifact, or corroborating source you would request next (e.g., PR code review approvals for commit a94f2b1, SEC-5519 ticket logs, or scheduler invocation parameters) and justify why."
              className="w-full resize-y border border-border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">Minimum 30 characters.</p>
          </div>

          {/* Question 06: Reasoning & Chronology */}
          <div className="space-y-2">
            <label className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              06 / Chronological Sequence & Access Path Reasoning
            </label>
            <textarea
              value={reasoning}
              onChange={(event) => setReasoning(event.target.value)}
              rows={4}
              placeholder="Detail the chronological sequence of access events from configuration and policy setup to token issuance, request validation, ACL evaluation, and object retrieval. Explain why human logins did not cause this event."
              className="w-full resize-y border border-border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">Minimum 50 characters.</p>
          </div>
        </div>

        {result && (
          <StageResultPanel
            stageNumber={2}
            result={result}
            areas={[
              { key: "findingScore", label: "Finding", max: 25 },
              { key: "evidenceScore", label: "Evidence", max: 25 },
              { key: "distractionScore", label: "Discernment", max: 10 },
              { key: "timelineScore", label: "Timeline", max: 10 },
              { key: "writtenScore", label: "Written Analysis", max: 30 },
            ]}
          />
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            onClick={() => void submitReport()}
            disabled={!reportComplete || submitting}
            className="flex items-center gap-2 bg-primary px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            {submitting ? "CHECKING REPORT…" : "SUBMIT INVESTIGATION REPORT"}
          </button>
          <button
            onClick={resetReport}
            className="flex items-center gap-2 border border-border px-4 py-2.5 font-mono text-xs tracking-wider transition-colors hover:border-primary"
          >
            <RotateCcw className="h-4 w-4" />
            RESET REPORT
          </button>
          {done && (
            <span className="flex items-center gap-2 px-3 py-2 font-mono text-xs text-primary">
              <CheckCircle2 className="h-4 w-4" />
              STAGE COMPLETE
            </span>
          )}
        </div>

        {!reportComplete && (
          <MissingRequirements
            items={[
              !finding.trim() && "Choose a finding (01)",
              !evidenceIds.trim() && "List at least one evidence ID (02)",
              needsChars("Established vs. unknown (03)", establishedVsUnknown, 40),
              needsChars("Alternative explanation (04)", alternative, 30),
              needsChars("Next evidence request (05)", nextEvidence, 30),
              needsChars("Sequence and reasoning (06)", reasoning, 50),
            ]}
          />
        )}

        <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          Reports are checked by the server. Sign in to save your progress to your profile and the
          leaderboard; otherwise it is kept on this device.
        </div>
        {submissionMessage && (
          <div className="mt-3 font-mono text-xs text-muted-foreground" role="status">
            {submissionMessage}
          </div>
        )}
      </AccessPanel>

      {(done || submitted) && (
        <div className="flex justify-end">
          <ContinueButton label="CONTINUE TO STAGE 03: EVIDENCE" onContinue={onContinue} />
        </div>
      )}
    </div>
  );
}

function AccessMetadata({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-background p-3">
      <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 break-words font-mono text-xs">{value}</div>
    </div>
  );
}

function AccessPanel({
  title,
  icon: IconComponent,
  children,
}: {
  title: string;
  icon?: Icon;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border bg-card p-5">
      <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-foreground">
        {IconComponent && <IconComponent className="h-4 w-4 text-primary" />}
        {title}
      </div>
      {children}
    </section>
  );
}
