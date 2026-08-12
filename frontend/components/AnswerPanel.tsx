"use client";

import { useState } from "react";
import { AgentResponse } from "@/lib/types";

export default function AnswerPanel({
  question,
  response
}: {
  question: string;
  response: AgentResponse;
}) {
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const { verification } = response;

  return (
    <div className="space-y-4">
      <p className="font-mono-ui text-[11px] tracking-wider uppercase" style={{ color: "var(--paper-dim)" }}>
        {question}
      </p>

      <p className="text-[19px] leading-[1.65]" style={{ color: "var(--paper)" }}>
        {response.answer}
      </p>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <span
          className="font-mono-ui text-[11px] px-2 py-1 rounded-sm border"
          style={{
            color: verification.passed ? "var(--sage)" : "var(--rust)",
            borderColor: verification.passed ? "var(--sage-dim)" : "var(--rust-dim)"
          }}
        >
          {verification.passed ? "VERIFIED" : `${verification.flaggedClaims.length} CLAIM(S) FLAGGED`}
        </span>
        <span className="font-mono-ui text-[11px]" style={{ color: "var(--paper-dim)" }}>
          confidence {(response.confidence * 100).toFixed(0)}% &middot; citation coverage{" "}
          {(response.citationCoverage * 100).toFixed(0)}%
        </span>
      </div>

      {verification.flaggedClaims.length > 0 && (
        <ul className="text-[13px] space-y-1 border-l-2 pl-3" style={{ borderColor: "var(--rust-dim)", color: "var(--paper-dim)" }}>
          {verification.flaggedClaims.map((claim, i) => (
            <li key={i}>&mdash; {claim}</li>
          ))}
        </ul>
      )}

      {response.citations.length > 0 && (
        <div className="pt-2">
          <p className="font-mono-ui text-[10px] tracking-[0.15em] uppercase mb-2" style={{ color: "var(--paper-dim)" }}>
            Sources
          </p>
          <div className="space-y-1.5">
            {response.citations.map((c, i) => (
              <button
                key={i}
                onClick={() => setActiveCitation(activeCitation === i ? null : i)}
                className="block w-full text-left text-[13px] rounded-sm px-3 py-2 transition-colors"
                style={{
                  background: activeCitation === i ? "var(--ink-raised)" : "transparent",
                  border: `1px solid ${activeCitation === i ? "var(--ink-line)" : "transparent"}`
                }}
              >
                <span
                  className="font-mono-ui text-[10px] mr-2"
                  style={{ color: c.supported ? "var(--sage)" : "var(--rust)" }}
                >
                  [{i + 1}]
                </span>
                <span style={{ color: "var(--paper-dim)" }}>{c.sentence}</span>
                {activeCitation === i && (
                  <span className="block mt-1 font-mono-ui text-[11px]" style={{ color: "var(--paper-dim)" }}>
                    chunk {c.chunkId.slice(0, 8)} &middot; doc {c.documentId.slice(0, 8)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
