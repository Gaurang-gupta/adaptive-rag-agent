# Adaptive RAG Agent — Project Decisions

## 1. Evaluation Corpus

The application accepts arbitrary user-uploaded documents during normal usage.

For evaluation, a fixed corpus is required so every benchmark run is reproducible.

Chosen corpus:

- My own project documentation
- Project READMEs
- Technical architecture documents
- Design documents

Reason:

This produces naturally ambiguous engineering questions, allows realistic query rewriting, and closely represents the type of knowledge base this system is intended to support.

---

## 2. Vector Store

Chosen vector database:

Qdrant

Reason:

This project uses Docker for local infrastructure only.

Qdrant provides:

- Stable local setup
- Excellent Node.js support
- Metadata filtering
- Workspace isolation
- Production-grade ANN search
- Easy interview explanation

No hosted vector database will be used.

---

## 3. Upload Storage

Raw uploaded files are stored locally.

Directory:

uploads/

Each uploaded document belongs to a workspace.

Workspace isolation is implemented using:

workspaceId

There is:

- no authentication
- no user accounts
- no cloud storage

The entire application is designed to run locally.

---

## 4. Repository Name

adaptive-rag-agent

---

## 5. Definition of Done

The project is considered complete when it includes:

- Next.js frontend
- Fastify backend
- PostgreSQL metadata store
- Qdrant vector search
- Hybrid retrieval (BM25 + Dense + RRF)
- Adaptive RAG agent
- Query rewriting
- Retrieval auditing
- Self verification
- Full audit trail
- Evaluation framework with measurable metrics
- MCP server
- Complete README documenting architecture and evaluation results

Deployment is intentionally out of scope.

The project only needs to run correctly on localhost.