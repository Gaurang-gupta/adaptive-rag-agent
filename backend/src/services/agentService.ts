import { searchChunks } from "./retrievalService.js";
import { generateAnswer } from "./generationService.js";
import { classifyQuery } from "./queryClassifier.js";
import { auditRetrieval } from "./retrievalAuditorService.js";
import { rewriteQuery } from "./queryRewriteService.js";
import { buildCitations } from "./citationService.js";
import { verifyAnswer } from "./verificationService.js";

import { RetrievedChunk } from "../types/retrieval.js";
import {
    AgentAttempt,
    AgentAuditTrail,
    AgentResponse
} from "../types/agent.js";

const MAX_RETRIES = 2; // hard cap: never allow an unbounded loop
const ABSTENTION_ANSWER =
    "I don't have enough information in the provided documents to answer this confidently, even after attempting to rephrase the query.";

interface AgentRequest {
    workspaceId: string;
    question: string;
    limit?: number;
}

export async function runAgent(
    request: AgentRequest
): Promise<AgentResponse> {
    const attempts: AgentAttempt[] = [];

    let currentQuery = request.question;
    let finalChunks: RetrievedChunk[] = [];
    let sufficientFound = false;

    for (let attemptNumber = 1; attemptNumber <= MAX_RETRIES + 1; attemptNumber++) {
        const queryAudit = classifyQuery(currentQuery);

        const retrievedChunks = await searchChunks(
            request.workspaceId,
            currentQuery,
            request.limit ?? 5
        );

        const retrievalAudit = auditRetrieval(retrievedChunks);

        const attempt: AgentAttempt = {
            attemptNumber,
            query: currentQuery,
            queryAudit: {
                category: queryAudit.category,
                reasons: queryAudit.reasons
            },
            retrievedChunks,
            retrievalAudit
        };

        const isLastAllowedAttempt = attemptNumber === MAX_RETRIES + 1;

        if (retrievalAudit.verdict === "SUFFICIENT") {
            attempts.push(attempt);
            finalChunks = retrievedChunks;
            sufficientFound = true;
            break;
        }

        if (isLastAllowedAttempt) {
            attempts.push(attempt);
            finalChunks = retrievedChunks; // keep best-effort chunks for transparency
            break;
        }

        // Weak retrieval and retries remain: rewrite and try again.
        const rewrite = await rewriteQuery(
            request.question,
            currentQuery,
            queryAudit,
            retrievalAudit
        );

        attempt.rewrite = rewrite;
        attempts.push(attempt);

        currentQuery = rewrite.rewrittenQuery;
    }

    const retryCount = attempts.length - 1;

    if (!sufficientFound) {
        const auditTrail: AgentAuditTrail = {
            originalQuery: request.question,
            attempts,
            finalDecision: "ABSTAINED",
            retryCount
        };

        return {
            answer: ABSTENTION_ANSWER,
            confidence: 0,
            citations: [],
            citationCoverage: 0,
            verification: { passed: true, flaggedClaims: [], checkedClaims: 0 },
            auditTrail
        };
    }

    const answer = await generateAnswer(request.question, finalChunks);

    const { citations, citationCoverage } = buildCitations(
        answer,
        finalChunks
    );

    const verification = await verifyAnswer(answer, finalChunks);

    // Simple, explainable confidence signal: retrieval strength, verification
    // outcome, and citation coverage each pull confidence down when weak.
    const lastAttempt = attempts[attempts.length - 1];
    let confidence = lastAttempt.retrievalAudit.verdict === "SUFFICIENT" ? 0.9 : 0.5;
    if (!verification.passed) confidence -= 0.3;
    if (citationCoverage < 0.5) confidence -= 0.2;
    confidence = Math.max(0, Math.min(1, confidence));

    const auditTrail: AgentAuditTrail = {
        originalQuery: request.question,
        attempts,
        finalDecision: "ANSWERED",
        retryCount
    };

    return {
        answer,
        confidence,
        citations,
        citationCoverage,
        verification,
        auditTrail
    };
}
