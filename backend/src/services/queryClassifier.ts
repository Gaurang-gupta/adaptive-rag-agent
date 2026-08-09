export type QueryCategory =
    | "GOOD"
    | "TOO_SHORT"
    | "LOW_INFORMATION"
    | "TOO_BROAD";

export interface QueryMetrics {
    tokenCount: number;
    characterCount: number;
    averageTokenLength: number;
    stopwordRatio: number;
    hasQuestionWord: boolean;
    endsWithQuestionMark: boolean;
}

export interface QueryClassification {
    category: QueryCategory;
    reasons: string[];
    metrics: QueryMetrics;
}

const STOPWORDS = new Set([
    "a", "an", "the", "is", "are", "was", "were",
    "to", "of", "for", "and", "or", "in", "on",
    "at", "with", "from", "by", "it", "this",
    "that", "these", "those", "can", "could",
    "should", "would", "do", "does", "did",
    "be", "been", "being", "me", "my", "your"
]);

const QUESTION_WORDS = new Set([
    "what",
    "why",
    "how",
    "when",
    "where",
    "which",
    "who",
    "whom",
    "whose",
    "explain",
    "describe",
    "compare"
]);

const LOW_INFORMATION_QUERIES = new Set([
    "tell me",
    "explain",
    "help",
    "can you help",
    "what about it",
    "more",
    "continue",
    "details"
]);

export function classifyQuery(query: string): QueryClassification {
    const normalized = query.trim().toLowerCase();

    const tokens = normalized
        .split(/\s+/)
        .filter(Boolean);

    const stopwordCount = tokens.filter(token => STOPWORDS.has(token)).length;

    const metrics: QueryMetrics = {
        tokenCount: tokens.length,
        characterCount: normalized.length,
        averageTokenLength:
            tokens.length === 0
                ? 0
                : tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length,
        stopwordRatio:
            tokens.length === 0
                ? 0
                : stopwordCount / tokens.length,
        hasQuestionWord: tokens.some(token => QUESTION_WORDS.has(token)),
        endsWithQuestionMark: normalized.endsWith("?")
    };

    const reasons: string[] = [];

    if ((metrics.stopwordRatio > 0.7 && !metrics.hasQuestionWord) || LOW_INFORMATION_QUERIES.has(normalized)) {
        reasons.push("Query contains very little useful information.");
        return {
            category: "LOW_INFORMATION",
            reasons,
            metrics
        };
    }

    if (metrics.tokenCount <= 2 || metrics.characterCount < 12) {
        reasons.push("Query is too short.");
        return {
            category: "TOO_SHORT",
            reasons,
            metrics
        };
    }

    if (
        metrics.tokenCount < 6 &&
        !metrics.hasQuestionWord
    ) {
        reasons.push("Query is broad and lacks context.");

        return {
            category: "TOO_BROAD",
            reasons,
            metrics
        };
    }

    return {
        category: "GOOD",
        reasons,
        metrics
    };
}