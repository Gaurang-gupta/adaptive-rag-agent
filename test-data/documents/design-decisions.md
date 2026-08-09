# Design Decisions

## Why Qdrant instead of a hosted vector database

The project is intentionally local-first: there is no deployment
requirement, and Docker is used only to run local infrastructure. Qdrant was
chosen over FAISS or a managed vector database because it runs easily in
Docker, has first-class Node.js client support, supports payload-based
metadata filtering (used for workspace isolation), and is a production-grade
choice that is easy to explain in a technical interview.

## Why hybrid retrieval instead of dense-only

Dense retrieval alone can miss exact keyword matches (identifiers, proper
nouns, acronyms) that a user's query contains verbatim. Keyword retrieval
alone misses semantic paraphrases. Reciprocal Rank Fusion combines both
without needing to tune a blending weight between two differently-scaled
similarity metrics, which keeps the fusion step simple and robust across
different embedding models.

## Why a bounded retry loop instead of an unbounded one

An unbounded self-correction loop risks looping indefinitely on a query the
knowledge base genuinely cannot answer, burning API calls and latency with
no benefit to the user. The agent is hard-capped at two rewrite attempts.
If retrieval is still judged weak after the second attempt, the agent
abstains and explains that the available knowledge base is insufficient,
rather than retrying forever or fabricating an answer from weak evidence.

## Why the query auditor runs independently of the retrieval auditor

Query auditing happens before retrieval and looks only at the text of the
query itself — is it too short, too vague, missing a question word, mostly
stopwords. Retrieval auditing happens after retrieval and looks at the
actual evidence returned — chunk count, fused relevance scores, and source
diversity. Keeping these two checks independent means a well-formed query
can still trigger a rewrite if the knowledge base simply does not contain
relevant material, and a poorly-formed query is flagged even if it
accidentally retrieves something.

## Relationship to the original Retrieval-Augmented Generation paper

The 2020 RAG paper by Lewis et al. is the intellectual foundation for
conditioning a generator on retrieved passages and for treating provenance
as a first-class concern. The paper does not describe query rewriting,
retry loops, retrieval auditors, or self-verification — those are additions
specific to this project's adaptive agent design, not something the
original paper introduced.

## Workspace isolation

There is no authentication system in this project. Instead, every uploaded
document, chunk, and query is scoped to a workspaceId. Every Qdrant search
includes a payload filter on workspaceId, and every SQL query joins through
the workspaceId on the parent Document row, so a query in one workspace can
never surface a chunk belonging to a different workspace.
