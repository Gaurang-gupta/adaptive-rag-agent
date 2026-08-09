import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { runAgent } from "./services/agentService.js";

const queryToolInputSchema = z.object({
    workspaceId: z.string().min(1).describe("The workspace whose knowledge base should be queried."),
    question: z.string().min(1).describe("The natural-language question to ask the knowledge base."),
    limit: z.number().int().positive().max(10).optional().describe("Max chunks to retrieve per attempt (default 5).")
});

const server = new Server(
    {
        name: "adaptive-rag-agent",
        version: "1.0.0"
    },
    {
        capabilities: {
            tools: {}
        }
    }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
        {
            name: "query_knowledge_base",
            description:
                "Query a workspace's knowledge base using the adaptive self-correcting RAG agent. " +
                "Runs hybrid retrieval, audits retrieval quality, rewrites the query and retries " +
                "(bounded, max 2 attempts) when evidence is weak, then generates a cited, " +
                "self-verified answer or abstains if the knowledge base is insufficient.",
            inputSchema: {
                type: "object",
                properties: {
                    workspaceId: {
                        type: "string",
                        description: "The workspace whose knowledge base should be queried."
                    },
                    question: {
                        type: "string",
                        description: "The natural-language question to ask the knowledge base."
                    },
                    limit: {
                        type: "number",
                        description: "Max chunks to retrieve per attempt (default 5)."
                    }
                },
                required: ["workspaceId", "question"]
            }
        }
    ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name !== "query_knowledge_base") {
        throw new Error(`Unknown tool: ${request.params.name}`);
    }

    const input = queryToolInputSchema.parse(request.params.arguments);

    try {
        const result = await runAgent({
            workspaceId: input.workspaceId,
            question: input.question,
            limit: input.limit
        });

        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(
                        {
                            answer: result.answer,
                            confidence: result.confidence,
                            citations: result.citations,
                            citationCoverage: result.citationCoverage,
                            verification: result.verification,
                            finalDecision: result.auditTrail.finalDecision,
                            retryCount: result.auditTrail.retryCount
                        },
                        null,
                        2
                    )
                }
            ]
        };
    } catch (error) {
        return {
            isError: true,
            content: [
                {
                    type: "text",
                    text: `query_knowledge_base failed: ${
                        error instanceof Error ? error.message : String(error)
                    }`
                }
            ]
        };
    }
});

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Adaptive RAG Agent MCP server running on stdio.");
}

main().catch((error) => {
    console.error("Fatal MCP server error:", error);
    process.exit(1);
});
