export type RewriteStrategy = "broaden" | "decompose" | "clarify";

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  score?: number;
}

export interface RetrievalAuditResult {
  verdict: "SUFFICIENT" | "WEAK";
  reasons: string[];
  topScore: number;
  averageScore: number;
  chunkCount: number;
}

export interface RewriteDecision {
  strategy: RewriteStrategy;
  reason: string;
  rewrittenQuery: string;
}

export interface AgentAttempt {
  attemptNumber: number;
  query: string;
  queryAudit: {
    category: string;
    reasons: string[];
  };
  retrievedChunks: RetrievedChunk[];
  retrievalAudit: RetrievalAuditResult;
  rewrite?: RewriteDecision;
}

export interface Citation {
  sentence: string;
  chunkId: string;
  documentId: string;
  supported: boolean;
}

export interface VerificationResult {
  passed: boolean;
  flaggedClaims: string[];
  checkedClaims: number;
}

export type FinalDecision = "ANSWERED" | "ABSTAINED";

export interface AgentAuditTrail {
  originalQuery: string;
  attempts: AgentAttempt[];
  finalDecision: FinalDecision;
  retryCount: number;
}

export interface AgentResponse {
  answer: string;
  confidence: number;
  citations: Citation[];
  citationCoverage: number;
  verification: VerificationResult;
  auditTrail: AgentAuditTrail;
}

export interface DocumentInfo {
    id: string;
    originalName: string;
    mimeType: string;
    uploadedAt: string;
    chunkCount: number;
}

export interface ChatTurn {
  id: string;
  question: string;
  response?: AgentResponse;
  loading?: boolean;
  error?: string;
}
