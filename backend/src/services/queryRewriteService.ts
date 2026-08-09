import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { env } from "../config/env.js";
import { QueryClassification } from "./queryClassifier.js";
import { RetrievalAuditResult, RewriteDecision } from "../types/agent.js";

const ai = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY
});

const MODEL = "gemini-2.5-flash";

const rewriteSchema = z.object({
    strategy: z.enum(["broaden", "decompose", "clarify"]),
    reason: z.string().min(1),
    rewrittenQuery: z.string().min(1)
});

function buildPrompt(
    originalQuery: string,
    currentQuery: string,
    queryAudit: QueryClassification,
    retrievalAudit: RetrievalAuditResult
): string {
    return `
You are a query rewriting module inside a self-correcting RAG agent.
The current query failed to retrieve sufficient evidence from the knowledge base.

Original user query: "${originalQuery}"
Query used for the failed attempt: "${currentQuery}"

Query audit findings: ${queryAudit.reasons.join("; ") || "none"}
Retrieval audit findings: ${retrievalAudit.reasons.join("; ")}

Choose exactly ONE rewrite strategy and produce a rewritten query:
- "broaden": the query is too narrow/specific; loosen it to surface more general related content.
- "decompose": the query bundles multiple sub-questions; rewrite it as a single, more focused sub-question most likely to hit indexed content.
- "clarify": the query assumes context (pronouns, "it", "this", prior turn context) that isn't stated; rewrite it as a fully self-contained, explicit query.

Respond with ONLY a JSON object, no markdown fences, no preamble, matching exactly:
{"strategy": "broaden" | "decompose" | "clarify", "reason": string, "rewrittenQuery": string}
`;
}

export async function rewriteQuery(
    originalQuery: string,
    currentQuery: string,
    queryAudit: QueryClassification,
    retrievalAudit: RetrievalAuditResult
): Promise<RewriteDecision> {
    const prompt = buildPrompt(
        originalQuery,
        currentQuery,
        queryAudit,
        retrievalAudit
    );

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt
    });

    const raw = (response.text ?? "").trim();
    const cleaned = raw
        .replace(/^```json/i, "")
        .replace(/^```/, "")
        .replace(/```$/, "")
        .trim();

    let parsedJson: unknown;

    try {
        parsedJson = JSON.parse(cleaned);
    } catch {
        // Malformed LLM output: fail safe with a deterministic fallback rewrite
        // rather than throwing and crashing the agent loop.
        return fallbackRewrite(originalQuery, currentQuery, retrievalAudit);
    }

    const parsed = rewriteSchema.safeParse(parsedJson);

    if (!parsed.success) {
        return fallbackRewrite(originalQuery, currentQuery, retrievalAudit);
    }

    return parsed.data;
}

function fallbackRewrite(
    originalQuery: string,
    currentQuery: string,
    retrievalAudit: RetrievalAuditResult
): RewriteDecision {
    // Deterministic fallback so a single malformed LLM response never breaks
    // the retry loop: broaden by stripping punctuation/qualifiers.
    const broadened = currentQuery
        .replace(/[?!.]/g, "")
        .split(" ")
        .filter((word) => word.length > 3)
        .join(" ");

    return {
        strategy: "broaden",
        reason:
            "LLM rewrite response could not be parsed; applied deterministic broadening fallback. " +
            retrievalAudit.reasons.join("; "),
        rewrittenQuery: broadened.length > 0 ? broadened : originalQuery
    };
}
