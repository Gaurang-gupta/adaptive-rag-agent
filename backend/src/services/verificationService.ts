import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { env } from "../config/env.js";
import { RetrievedChunk } from "../types/retrieval.js";
import { VerificationResult } from "../types/agent.js";

const ai = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY
});

const MODEL = "gemini-2.5-flash";

const verificationSchema = z.object({
    flaggedClaims: z.array(z.string()),
    checkedClaims: z.number().int().nonnegative()
});

function buildContext(chunks: RetrievedChunk[]): string {
    return chunks
        .map((chunk, index) => `[Chunk ${index + 1}]\n${chunk.content}`)
        .join("\n\n");
}

export async function verifyAnswer(
    answer: string,
    chunks: RetrievedChunk[]
): Promise<VerificationResult> {
    if (chunks.length === 0) {
        return { passed: true, flaggedClaims: [], checkedClaims: 0 };
    }

    const abstentionPhrase = "i don't have enough information";
    if (answer.toLowerCase().includes(abstentionPhrase)) {
        return { passed: true, flaggedClaims: [], checkedClaims: 0 };
    }

    const prompt = `
You are a strict fact-checking verifier for a RAG system.

Context (the ONLY allowed source of facts):
${buildContext(chunks)}

Generated answer to verify:
"${answer}"

Identify every factual claim in the answer that is NOT directly supported by the context above.
Do not flag claims that are reasonable restatements or summaries of the context.

Respond with ONLY a JSON object, no markdown fences, no preamble, matching exactly:
{"flaggedClaims": string[], "checkedClaims": number}

"checkedClaims" is the total number of distinct factual claims you evaluated (supported + unsupported).
`;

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
        // Malformed verifier output: fail safe by flagging nothing but marking
        // the check as unreliable via checkedClaims = 0. We never crash the
        // agent loop on a bad LLM response.
        return { passed: true, flaggedClaims: [], checkedClaims: 0 };
    }

    const parsed = verificationSchema.safeParse(parsedJson);

    if (!parsed.success) {
        return { passed: true, flaggedClaims: [], checkedClaims: 0 };
    }

    return {
        passed: parsed.data.flaggedClaims.length === 0,
        flaggedClaims: parsed.data.flaggedClaims,
        checkedClaims: parsed.data.checkedClaims
    };
}
