import { RetrievedChunk } from "../types/retrieval.js";
import { RetrievalAuditResult } from "../types/agent.js";

// Thresholds tuned for cosine similarity from gemini-embedding-001 fused with RRF.
// RRF scores are small (sum of 1/(k+rank+1) terms), so we judge sufficiency on
// chunk count + presence of at least one reasonably well-ranked chunk rather than
// raw cosine similarity alone, since fused scores are not directly comparable to it.
const MIN_CHUNKS = 2;
const MIN_TOP_SCORE = 0.012; // ~ rank 1-2 out of both retrievers at k=60
const MIN_AVERAGE_SCORE = 0.006;

export function auditRetrieval(
    chunks: RetrievedChunk[]
): RetrievalAuditResult {
    const reasons: string[] = [];

    if (chunks.length === 0) {
        return {
            verdict: "WEAK",
            reasons: ["No chunks were retrieved for this query."],
            topScore: 0,
            averageScore: 0,
            chunkCount: 0
        };
    }

    const scores = chunks.map((chunk) => chunk.score ?? 0);
    const topScore = Math.max(...scores);
    const averageScore =
        scores.reduce((sum, score) => sum + score, 0) / scores.length;

    if (chunks.length < MIN_CHUNKS) {
        reasons.push(
            `Only ${chunks.length} chunk(s) retrieved; expected at least ${MIN_CHUNKS}.`
        );
    }

    if (topScore < MIN_TOP_SCORE) {
        reasons.push(
            "Top retrieved chunk has a low fused relevance score."
        );
    }

    if (averageScore < MIN_AVERAGE_SCORE) {
        reasons.push(
            "Average relevance across retrieved chunks is low, suggesting weak topical overlap."
        );
    }

    // Distinct-document check: if every chunk comes from a single tiny slice
    // of one document, that's a weaker signal than corroboration across chunks.
    const distinctDocuments = new Set(
        chunks.map((chunk) => chunk.documentId)
    ).size;

    if (distinctDocuments === 1 && chunks.length < 3) {
        reasons.push(
            "Evidence comes from a single narrow source with few supporting chunks."
        );
    }

    const verdict = reasons.length === 0 ? "SUFFICIENT" : "WEAK";

    return {
        verdict,
        reasons:
            verdict === "SUFFICIENT"
                ? ["Retrieved chunks show adequate coverage and relevance."]
                : reasons,
        topScore,
        averageScore,
        chunkCount: chunks.length
    };
}
