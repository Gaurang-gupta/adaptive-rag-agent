import { runAgent } from "./agentService.js";
import { AgentResponse } from "../types/agent.js";

interface ChatRequest {
    workspaceId: string;
    question: string;
    limit?: number;
}

export async function chat(request: ChatRequest): Promise<AgentResponse> {
    return runAgent(request);
}
