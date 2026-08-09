# Evaluation Methodology

## Purpose

The live application accepts arbitrary user-uploaded documents, but
arbitrary uploads make evaluation results non-reproducible from run to run.
To measure whether the adaptive agent loop actually improves outcomes, the
evaluation harness uses a small fixed corpus consisting of this project's
own documentation: architecture notes, design-decision records, and this
methodology document itself.

## Test dataset

The evaluation dataset contains a fixed set of hand-labeled queries divided
into three categories:

1. Clearly answerable queries, where the fixed corpus directly contains the
   answer.
2. Clearly unanswerable queries, about topics the fixed corpus does not
   cover at all, such as unrelated third-party products or facts nowhere in
   the documents.
3. Poorly phrased queries that are answerable only after correction — for
   example queries that are too vague, bundle multiple sub-questions
   together, or rely on unstated context — where the underlying answer does
   exist in the corpus but the literal query text retrieves weak evidence.

## Metrics

### Correction success rate

Of the poorly phrased queries, the percentage that fail under the baseline
(single-shot, no rewriting) pipeline but succeed under the adaptive agent
after query rewriting.

### Faithfulness rate

The percentage of generated answers that pass self-verification with zero
flagged unsupported claims.

### Abstention precision

Of all queries where the system chose to abstain, the percentage that were
actually drawn from the clearly-unanswerable category. A low abstention
precision means the system is abstaining on questions it could have
answered.

### Citation coverage

The percentage of generated answer sentences that carry a citation to a
retrieved chunk with sufficient lexical overlap to be considered supported.

## Baseline vs adaptive comparison

The baseline pipeline performs a single retrieval pass and a single
generation call, with no retrieval auditing, no query rewriting, and no
retry. The adaptive pipeline adds the retrieval auditor, the bounded
rewrite-and-retry loop, citation mapping, and self-verification. Running
both pipelines over the same fixed dataset and comparing their metrics is
how the evaluation harness demonstrates whether the adaptive mechanism is
actually worth its added latency and API cost, rather than assuming it
helps.
