# Adaptive RAG Agent — System Architecture

## Overview

The Adaptive RAG Agent is a local-first retrieval-augmented generation system.
It ingests user-uploaded documents (PDF, TXT, MD), indexes them for hybrid
retrieval, and answers questions using a self-correcting agent loop rather
than a single-shot retrieve-then-generate pipeline.

## Components

### Ingestion pipeline

Uploaded files are stored on disk under `uploads/`. Text is extracted with a
mime-type-specific parser (pdfjs-dist for PDFs, direct read for TXT/MD). The
extracted text is split into overlapping chunks of roughly 1000 characters
with a 200 character overlap, using sentence-boundary-aware splitting so
chunks do not cut mid-sentence when avoidable.

### Storage

PostgreSQL stores workspace, document, and chunk metadata via Prisma. Each
chunk row stores its raw content and, once indexed, the id of its
corresponding vector in Qdrant. Every table that can be scoped to a
workspace is scoped to a workspace, and every retrieval query filters on
workspaceId so one workspace can never see another workspace's chunks.

### Vector search

Qdrant stores dense embeddings produced by the Gemini `gemini-embedding-001`
model at 3072 dimensions, using cosine distance. Each point's payload
carries the workspaceId, documentId, chunkId, chunkIndex, and content so
retrieval results can be returned without a second database round trip.

### Hybrid retrieval

Retrieval combines two signals: a dense vector search against Qdrant, and a
keyword search against PostgreSQL using `tsvector`/`websearch_to_tsquery`.
The two ranked lists are combined with Reciprocal Rank Fusion (RRF), which
sums 1/(k + rank + 1) across both lists for every chunk, using k = 60. This
means a chunk that ranks well in either retriever gets rewarded, and a
chunk that ranks well in both gets rewarded more, without requiring the two
score scales to be directly comparable.

### Adaptive agent loop

Instead of answering from the first retrieval attempt, the agent audits the
retrieval result. If the retrieved chunks are judged weak — too few chunks,
low fused relevance scores, or evidence concentrated in a single narrow
source — the agent rewrites the query using one of three strategies
(broaden, decompose, clarify) and retries. The retry loop is hard-capped at
two rewrite attempts, so the agent can never loop indefinitely. If retrieval
is still weak after the retry budget is exhausted, the agent abstains rather
than hallucinating an answer.

### Citations and verification

Once an answer is generated, each sentence in the answer is matched against
the retrieved chunks using lexical token overlap, producing a citation that
names the source chunk and document. A citation coverage metric reports the
percentage of answer sentences with a supported citation. Separately, a
verification step asks the generation model to identify any claims in the
answer that are not actually supported by the retrieved context; if
unsupported claims are found, they are surfaced to the caller rather than
silently accepted.

## Non-goals

The system has no authentication and no cloud deployment. It is designed to
be cloned and run entirely on localhost using Docker for PostgreSQL and
Qdrant.
