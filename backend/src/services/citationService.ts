import { RetrievedChunk } from "../types/retrieval.js";
import { Citation } from "../types/agent.js";

const STOPWORDS = new Set([
    "the", "a", "an", "is", "are", "was", "were", "to", "of", "for",
    "and", "or", "in", "on", "at", "with", "from", "by", "it", "this",
    "that", "these", "those", "as", "be", "been", "being", "not"
]);

const SUPPORT_THRESHOLD = 0.2;

function splitIntoSentences(text: string): string[] {
    return text
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter((sentence) => sentence.length > 0);
}

function tokenize(text: string): Set<string> {
    return new Set(
        text
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .split(/\s+/)
            .filter((token) => token.length > 2 && !STOPWORDS.has(token))
    );
}

// Jaccard-style overlap between a generated sentence and a retrieved chunk.
// Deterministic and cheap - avoids an extra LLM call per sentence.
function overlapScore(sentenceTokens: Set<string>, chunkTokens: Set<string>): number {
    if (sentenceTokens.size === 0) return 0;

    let intersection = 0;
    for (const token of sentenceTokens) {
        if (chunkTokens.has(token)) intersection++;
    }

    return intersection / sentenceTokens.size;
}

export function buildCitations(
    answer: string,
    chunks: RetrievedChunk[]
): { citations: Citation[]; citationCoverage: number } {
    const abstentionPhrase = "i don't have enough information";

    if (answer.toLowerCase().includes(abstentionPhrase) || chunks.length === 0) {
        return { citations: [], citationCoverage: 0 };
    }

    const chunkTokenSets = chunks.map((chunk) => ({
        chunk,
        tokens: tokenize(chunk.content)
    }));

    const sentences = splitIntoSentences(answer);
    const citations: Citation[] = [];

    for (const sentence of sentences) {
        const sentenceTokens = tokenize(sentence);

        let best: { chunk: RetrievedChunk; score: number } | null = null;

        for (const { chunk, tokens } of chunkTokenSets) {
            const score = overlapScore(sentenceTokens, tokens);

            if (!best || score > best.score) {
                best = { chunk, score };
            }
        }

        if (!best) continue;

        citations.push({
            sentence,
            chunkId: best.chunk.chunkId,
            documentId: best.chunk.documentId,
            supported: best.score >= SUPPORT_THRESHOLD
        });
    }

    const claimSentences = citations.filter(
        // ignore trivial/very short filler sentences from coverage denominator
        (citation) => tokenize(citation.sentence).size > 0
    );

    const supportedCount = claimSentences.filter((c) => c.supported).length;

    const citationCoverage =
        claimSentences.length === 0
            ? 0
            : supportedCount / claimSentences.length;

    return { citations, citationCoverage };
}
