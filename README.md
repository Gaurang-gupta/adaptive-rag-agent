# Adaptive RAG Agent

A local-first, self-correcting Retrieval-Augmented Generation system. Instead
of a single retrieve-then-generate pass, the agent audits its own retrieval
quality, rewrites the query and retries (bounded) when evidence is weak,
cites every claim back to a source chunk, and self-verifies its answer
before returning it — abstaining rather than hallucinating when the
knowledge base genuinely doesn't have the answer.

## What makes this different from a normal RAG system

A standard RAG pipeline retrieves once and generates once, regardless of
whether the retrieved evidence is actually any good. This project adds a
closed correction loop on top of that baseline:

1. **Query auditor** — flags queries that are too short, too vague, or too
   broad before retrieval even happens.
2. **Retrieval auditor** — after retrieval, judges whether the evidence is
   actually sufficient (chunk count, fused relevance score, source
   diversity), not just "did we get results back."
3. **Query rewriter** — if retrieval is weak, an LLM call rewrites the query
   using one of three strategies (broaden / decompose / clarify) and the
   loop retries.
4. **Bounded retry** — hard-capped at 2 rewrite attempts. It can never loop
   forever.
5. **Abstention** — if retrieval is still weak after the retry budget, the
   agent says so explicitly instead of generating from weak evidence.
6. **Citations** — every answer sentence is mapped back to the retrieved
   chunk that supports it, with a citation coverage metric.
7. **Self-verification** — a separate LLM pass checks the generated answer
   for claims not actually supported by the retrieved context, and flags
   them.
8. **Evaluation harness** — a fixed, reproducible corpus and hand-labeled
   query set measure whether all of the above actually helps, compared to
   the baseline pipeline. See [`eval_results.md`](./eval_results.md) after
   running `pnpm eval`.
9. **Case-file UI** — a Next.js frontend renders every `/chat` response as
   a chat turn alongside its full audit trail: per-attempt retrieval
   verdicts, rewrite reasoning, citations, and verification status, plus a
   list of documents already indexed in the current workspace.

## Architecture

```
                 ┌─────────────┐
  upload ──────▶ │  Ingestion  │  parse (pdf/txt/md) → chunk → embed → index
                 └─────────────┘
                        │
                        ▼
              ┌────────────────────┐
              │ PostgreSQL (Prisma)│  workspace / document / chunk metadata
              └────────────────────┘
                        │
                        ▼
              ┌────────────────────┐
              │       Qdrant       │  dense vectors, workspace-filtered
              └────────────────────┘

  question ──▶ ┌────────────────────────────────────────────┐
               │              Adaptive Agent                 │
               │  query audit → hybrid retrieval (BM25+dense  │
               │  RRF fusion) → retrieval audit → [rewrite +  │
               │  retry, max 2] → generate → cite → verify    │
               └────────────────────────────────────────────┘
                        │
                        ▼
        answer + confidence + citations + verification + audit trail
                        │
                        ▼
              ┌────────────────────┐
              │  Next.js frontend   │  chat + audit-trail case log + doc list
              └────────────────────┘
```

Both the HTTP API (`/chat`) and the MCP server (`query_knowledge_base`)
call the same `runAgent()` orchestrator in `backend/src/services/agentService.ts` —
there is exactly one RAG implementation, not two parallel ones. The
frontend is a thin visualization layer on top of that same `/chat`
response; it introduces no separate logic of its own.

## Project structure

```
adaptive-rag-agent/
├── backend/
│   ├── prisma/schema.prisma        Workspace / Document / Chunk
│   └── src/
│       ├── config/env.ts
│       ├── db/prisma.ts
│       ├── routes/                 upload, search, chat, documents, health (Fastify)
│       ├── services/
│       │   ├── uploadService.ts, parserService.ts, chunkService.ts
│       │   ├── embeddingService.ts, qdrantService.ts
│       │   ├── keywordRetrievalService.ts, rrfService.ts, retrievalService.ts
│       │   ├── indexingService.ts, queryClassifier.ts
│       │   ├── retrievalAuditorService.ts   (Phase 3)
│       │   ├── queryRewriteService.ts       (Phase 3)
│       │   ├── citationService.ts           (Phase 3)
│       │   ├── verificationService.ts       (Phase 3)
│       │   ├── agentService.ts              (Phase 3 orchestrator)
│       │   └── generationService.ts
│       ├── eval/
│       │   ├── seedCorpus.ts       seeds the fixed eval corpus (idempotent)
│       │   ├── baselineService.ts  single-shot pipeline, no correction
│       │   └── runEval.ts          runs both pipelines, writes eval_results.md
│       ├── mcpServer.ts            MCP server: query_knowledge_base
│       └── __tests__/              unit + agent-behavior + 1 integration file
├── frontend/
│   ├── app/                        single page: workspace input, chat, doc list
│   ├── components/                 AnswerPanel, AuditTrail, DocumentList
│   └── lib/                        typed API client + shared types
├── test-data/
│   ├── documents/                  fixed eval corpus (this project's own docs)
│   └── queries/eval-dataset.json   30 hand-labeled queries
├── docker-compose.yml              postgres + qdrant
└── eval_results.md                 generated by `pnpm eval`
```

## Tech stack

Next.js · TypeScript · Fastify · PostgreSQL · Prisma · Qdrant · hand-rolled
hybrid retrieval (BM25-style Postgres full-text search + dense vectors,
fused with RRF) · Gemini API (`gemini-embedding-001` for embeddings,
`gemini-2.5-flash` for generation, rewriting, and verification) · Zod ·
Pino · pnpm · Docker · Vitest · MCP SDK · Tailwind CSS.

## Local setup

```bash
# 1. Start Postgres + Qdrant
docker compose up -d

# 2. Install and configure backend
cd backend
pnpm install
cp .env.example .env    # fill in GEMINI_API_KEY (see below)

# 3. Apply the schema
pnpm prisma:migrate

# 4. Run the backend
pnpm dev
```

### Environment variables (`backend/.env`)

```
PORT=3001
HOST=0.0.0.0
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/adaptive_rag
UPLOAD_DIR=../uploads
GEMINI_API_KEY=your-key-here
```

Get a Gemini API key from https://aistudio.google.com/apikey — the free
tier is sufficient for local development and for running the evaluation
harness.

### Docker

`docker-compose.yml` runs Postgres 16 and Qdrant, with data persisted to
`./postgres-data` and `./qdrant-data`. No other infrastructure is required
and none is deployed anywhere — this is a localhost-only project by design.

## Running the backend

```bash
cd backend
pnpm dev          # http://localhost:3001
```

Key endpoints:
- `POST /upload` — multipart file upload, header `x-workspace-id: <id>`
- `POST /search` — raw hybrid retrieval, `{ workspaceId, query, limit? }`
- `POST /chat` — full adaptive agent, `{ workspaceId, question, limit? }`,
  returns `{ answer, confidence, citations, citationCoverage, verification, auditTrail }`
- `GET /documents?workspaceId=<id>` — lists indexed documents for a
  workspace (`originalName`, `mimeType`, `uploadedAt`, `chunkCount`), used
  by the frontend to prevent duplicate uploads
- `GET /health`

Create a workspace quickly with `pnpm workspace:create`.

## Running the frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL, defaults to http://localhost:3001
npm run dev                        # http://localhost:3000
```

Requires the backend running on the URL set in `.env.local`. Paste a
workspace id (from `pnpm workspace:create`) into the header field, upload a
document, then ask a question. Each answer opens its audit trail in the
right-hand panel — the retrieval attempts, rewrite reasoning, and
verification result behind that specific answer. The document list in the
header (`N indexed`) shows what's already in the workspace and warns before
re-indexing a file with a matching name.

## Running tests

```bash
cd backend
pnpm test
```

This runs the full deterministic suite (unit tests for chunking, RRF,
query auditing, retrieval auditing, citation mapping, and agent-behavior
tests for the retry loop, correction success/failure, abstention, and
verification) with **no external dependencies** — Gemini, Postgres, and
Qdrant are all mocked at the module boundary. It completes in ~2 seconds
and is what `pnpm test` runs by default.

A small separate integration suite exercises the real pipeline end-to-end
(live ingestion, live hybrid retrieval, live agent run, workspace
isolation) against actual Postgres/Qdrant/Gemini:

```bash
docker compose up -d
pnpm test:integration   # requires GEMINI_API_KEY, hits real services
```

This is intentionally excluded from the default `pnpm test` run so it stays
fast and free to run repeatedly.

## Running the evaluation

```bash
cd backend
pnpm eval
```

This seeds the fixed evaluation corpus (`test-data/documents/`, this
project's own architecture/design/evaluation docs) into a deterministic
workspace, runs all 30 hand-labeled queries (`test-data/queries/eval-dataset.json`)
through both the baseline pipeline and the adaptive agent, and writes
`eval_results.md` with:

- Baseline vs adaptive accuracy
- Correction success rate
- Faithfulness rate
- Abstention precision
- Citation coverage
- Supporting stats: average retries, average top retrieval score, verification failures

Re-running `pnpm eval` reseeds the corpus from scratch each time, so results
are reproducible. All numbers in `eval_results.md` come from an actual run —
none are hand-typed.

## Evaluation results

See [`eval_results.md`](./eval_results.md), generated by `pnpm eval`. Run it
yourself after setting `GEMINI_API_KEY` — results depend on live model
output and are not committed as static claims here.

## MCP usage

```bash
cd backend
pnpm mcp
```

Exposes a single tool, `query_knowledge_base`, over stdio:

```json
{
  "workspaceId": "your-workspace-id",
  "question": "How does hybrid retrieval work?",
  "limit": 5
}
```

It calls the exact same `runAgent()` used by `/chat` — no duplicated RAG
logic. Point any MCP-compatible client (Claude Desktop, an MCP inspector,
etc.) at `pnpm mcp` (or `tsx src/mcpServer.ts` from `backend/`) to use it.

## Example workflow

```bash
# create a workspace
pnpm --dir backend workspace:create

# upload a doc
curl -X POST http://localhost:3001/upload \
  -H "x-workspace-id: <id>" \
  -F "file=@./some-doc.pdf"

# ask a question
curl -X POST http://localhost:3001/chat \
  -H "Content-Type: application/json" \
  -d '{"workspaceId":"<id>","question":"What does this document say about X?"}'
```

Or do the same through the frontend at `http://localhost:3000` once both
servers are running.

A weak-retrieval / correction demo: ask a deliberately vague question
("explain it", "tell me about the loop thing") against a workspace with
real content — the response's `auditTrail.attempts` array (and the
frontend's case-log panel) will show the first attempt judged WEAK, a
rewrite decision, and a second attempt.

## Relationship to the original RAG paper

The 2020 Retrieval-Augmented Generation paper (Lewis et al.) is the
intellectual foundation for conditioning generation on retrieved passages
and for treating provenance as a first-class concern. It is **not** the
source of the query rewriting, retry loop, retrieval auditor, or
self-verification in this project — those are this project's own additions
on top of that foundation, not something the original paper describes.

## Limitations / future improvements

- Citation matching uses lexical token overlap rather than an embedding- or
  LLM-based entailment check — cheap and deterministic, but will miss
  citations for answer sentences that are valid paraphrases with little
  word overlap with their source chunk.
- Retrieval-audit thresholds are heuristic constants tuned by inspection,
  not learned or calibrated against a labeled sufficiency dataset.
- No authentication or multi-user access control — workspaces are isolated
  by ID only, appropriate for a local single-user tool, not for a
  multi-tenant deployment.
- No document deletion — documents can be listed but not removed via the
  API or UI; re-indexing a duplicate is only guarded against client-side,
  not prevented server-side.
- Multi-passage consistency checking (marked optional in the original
  brief) was not implemented, to keep the core loop (retrieval → audit →
  rewrite → verify) stable and simple.