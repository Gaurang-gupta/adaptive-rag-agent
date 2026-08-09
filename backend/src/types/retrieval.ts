export interface RetrievedChunk {
    chunkId: string;
    documentId: string;
    chunkIndex: number;
    content: string;
    score?: number;
}

export interface QueryClassification {
    category: QueryCategory;
    reasons: string[];
    metrics: {
        tokenCount: number;
        characterCount: number;
        averageTokenLength: number;
        stopwordRatio: number;
        hasQuestionWord: boolean;
        endsWithQuestionMark: boolean;
    };
}

export type QueryCategory =
    | "GOOD"
    | "TOO_SHORT"
    | "TOO_BROAD"
    | "LOW_INFORMATION";