import { searchChunks } from "../services/retrievalService.js";
import { generateAnswer } from "../services/generationService.js";
import { RetrievedChunk } from "../types/retrieval.js";

export interface BaselineResult {
    answer: string;
    chunks: RetrievedChunk[];
    abstained: boolean;
}

const ABSTENTION_PHRASE = "i don't have enough information";

export async function runBaseline(
    workspaceId: string,
    question: string,
    limit = 5
): Promise<BaselineResult> {
    const chunks = await searchChunks(workspaceId, question, limit);
    const answer = await generateAnswer(question, chunks);

    return {
        answer,
        chunks,
        abstained: answer.toLowerCase().includes(ABSTENTION_PHRASE)
    };
}
