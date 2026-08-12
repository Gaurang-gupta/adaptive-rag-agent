"use client";

import { AgentAuditTrail } from "@/lib/types";

function VerdictStamp({ verdict }: { verdict: "SUFFICIENT" | "WEAK" }) {
  const isSufficient = verdict === "SUFFICIENT";
  return (
    <span
      className="font-mono-ui text-[11px] tracking-wider px-2 py-[3px] border rounded-sm rotate-[-1.5deg] inline-block"
      style={{
        color: isSufficient ? "var(--sage)" : "var(--rust)",
        borderColor: isSufficient ? "var(--sage-dim)" : "var(--rust-dim)",
        background: isSufficient ? "var(--sage-dim)" : "var(--rust-dim)"
      }}
    >
      {verdict}
    </span>
  );
}

export default function AuditTrail({ trail }: { trail: AgentAuditTrail }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="px-5 py-4 border-b" style={{ borderColor: "var(--ink-line)" }}>
        <p className="font-mono-ui text-[10px] tracking-[0.15em] uppercase" style={{ color: "var(--paper-dim)" }}>
          Case log &middot; {trail.retryCount} {trail.retryCount === 1 ? "retry" : "retries"} &middot;{" "}
          <span style={{ color: trail.finalDecision === "ANSWERED" ? "var(--sage)" : "var(--rust)" }}>
            {trail.finalDecision}
          </span>
        </p>
      </div>

      <ol className="px-5 py-4 space-y-6">
        {trail.attempts.map((attempt, i) => (
          <li key={attempt.attemptNumber} className="relative pl-8">
            {/* connecting line */}
            {i < trail.attempts.length - 1 && (
              <span
                className="absolute left-[13px] top-7 bottom-[-24px] w-px"
                style={{ background: "var(--ink-line)" }}
              />
            )}
            <span
              className="absolute left-0 top-0 w-7 h-7 flex items-center justify-center rounded-full font-mono-ui text-xs border"
              style={{ borderColor: "var(--ink-line)", background: "var(--ink-raised)" }}
            >
              {attempt.attemptNumber}
            </span>

            <div className="space-y-2">
              <p className="font-mono-ui text-[13px] leading-snug" style={{ color: "var(--paper)" }}>
                &ldquo;{attempt.query}&rdquo;
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <VerdictStamp verdict={attempt.retrievalAudit.verdict} />
                <span className="font-mono-ui text-[11px]" style={{ color: "var(--paper-dim)" }}>
                  top {attempt.retrievalAudit.topScore.toFixed(2)} &middot; avg{" "}
                  {attempt.retrievalAudit.averageScore.toFixed(2)} &middot; {attempt.retrievalAudit.chunkCount} chunks
                </span>
              </div>

              {attempt.retrievalAudit.reasons.length > 0 && (
                <ul className="text-[13px] space-y-0.5" style={{ color: "var(--paper-dim)" }}>
                  {attempt.retrievalAudit.reasons.map((r, idx) => (
                    <li key={idx}>&mdash; {r}</li>
                  ))}
                </ul>
              )}

              {attempt.rewrite && (
                <div
                  className="mt-2 border-l-2 pl-3 py-1"
                  style={{ borderColor: "var(--rust-dim)" }}
                >
                  <p className="font-mono-ui text-[10px] tracking-wider uppercase" style={{ color: "var(--rust)" }}>
                    rewrite &middot; {attempt.rewrite.strategy}
                  </p>
                  <p className="text-[13px] mt-1" style={{ color: "var(--paper-dim)" }}>
                    {attempt.rewrite.reason}
                  </p>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
