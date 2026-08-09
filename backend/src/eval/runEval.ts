import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { seedEvalCorpus, EVAL_WORKSPACE_ID } from "./seedCorpus.js";
import { runBaseline } from "./baselineService.js";
import { runAgent } from "../services/agentService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

type Category = "answerable" | "unanswerable" | "poorly_phrased";

interface EvalQuery {
    id: string;
    category: Category;
    query: string;
}

interface QueryResult {
    id: string;
    category: Category;
    query: string;
    baselineAbstained: boolean;
    baselineCorrect: boolean;
    adaptiveAbstained: boolean;
    adaptiveCorrect: boolean;
    retryCount: number;
    topRetrievalScoreAttempt1: number;
    verificationPassed: boolean;
    citationCoverage: number;
}

function isCorrect(category: Category, abstained: boolean): boolean {
    // answerable & poorly_phrased: correct means it produced an answer.
    // unanswerable: correct means it (rightly) abstained.
    return category === "unanswerable" ? abstained : !abstained;
}

async function loadDataset(): Promise<EvalQuery[]> {
    const datasetPath = path.resolve(
        __dirname,
        "../../../test-data/queries/eval-dataset.json"
    );
    const raw = await fs.readFile(datasetPath, "utf8");
    return JSON.parse(raw) as EvalQuery[];
}

async function main() {
    console.log("Seeding fixed evaluation corpus...");
    await seedEvalCorpus();

    const dataset = await loadDataset();
    const results: QueryResult[] = [];

    console.log(`Running ${dataset.length} queries through baseline and adaptive pipelines...`);

    for (const item of dataset) {
        console.log(`  [${item.id}] ${item.category}: "${item.query}"`);

        const baseline = await runBaseline(EVAL_WORKSPACE_ID, item.query);
        const adaptive = await runAgent({
            workspaceId: EVAL_WORKSPACE_ID,
            question: item.query
        });

        const adaptiveAbstained = adaptive.auditTrail.finalDecision === "ABSTAINED";

        results.push({
            id: item.id,
            category: item.category,
            query: item.query,
            baselineAbstained: baseline.abstained,
            baselineCorrect: isCorrect(item.category, baseline.abstained),
            adaptiveAbstained,
            adaptiveCorrect: isCorrect(item.category, adaptiveAbstained),
            retryCount: adaptive.auditTrail.retryCount,
            topRetrievalScoreAttempt1:
                adaptive.auditTrail.attempts[0]?.retrievalAudit.topScore ?? 0,
            verificationPassed: adaptive.verification.passed,
            citationCoverage: adaptive.citationCoverage
        });
    }

    const report = buildReport(results);

    const outputPath = path.resolve(__dirname, "../../../eval_results.md");
    await fs.writeFile(outputPath, report, "utf8");

    console.log(`\nEvaluation complete. Report written to ${outputPath}`);
}

function pct(n: number): string {
    return `${(n * 100).toFixed(1)}%`;
}

function buildReport(results: QueryResult[]): string {
    const total = results.length;

    const baselineAccuracy =
        results.filter((r) => r.baselineCorrect).length / total;
    const adaptiveAccuracy =
        results.filter((r) => r.adaptiveCorrect).length / total;

    const byCategory = (category: Category) =>
        results.filter((r) => r.category === category);

    const poorlyPhrased = byCategory("poorly_phrased");
    const unanswerable = byCategory("unanswerable");

    // Correction success rate: poorly phrased queries baseline got wrong
    // (abstained) that the adaptive loop got right (answered) after rewriting.
    const correctable = poorlyPhrased.filter((r) => r.baselineAbstained);
    const corrected = correctable.filter((r) => !r.adaptiveAbstained);
    const correctionSuccessRate =
        poorlyPhrased.length === 0
            ? 0
            : corrected.length / poorlyPhrased.length;

    const answeredAdaptive = results.filter((r) => !r.adaptiveAbstained);
    const faithfulnessRate =
        answeredAdaptive.length === 0
            ? 0
            : answeredAdaptive.filter((r) => r.verificationPassed).length /
              answeredAdaptive.length;

    const abstainedAdaptive = results.filter((r) => r.adaptiveAbstained);
    const abstentionPrecision =
        abstainedAdaptive.length === 0
            ? 0
            : abstainedAdaptive.filter((r) => r.category === "unanswerable")
                  .length / abstainedAdaptive.length;

    const avgCitationCoverage =
        answeredAdaptive.length === 0
            ? 0
            : answeredAdaptive.reduce((sum, r) => sum + r.citationCoverage, 0) /
              answeredAdaptive.length;

    const avgRetries =
        results.reduce((sum, r) => sum + r.retryCount, 0) / total;

    const avgTopScoreAttempt1 =
        results.reduce((sum, r) => sum + r.topRetrievalScoreAttempt1, 0) /
        total;

    const verificationFailures = results.filter(
        (r) => !r.verificationPassed
    ).length;

    const rows = results
        .map(
            (r) =>
                `| ${r.id} | ${r.category} | ${r.baselineCorrect ? "✅" : "❌"} | ${
                    r.adaptiveCorrect ? "✅" : "❌"
                } | ${r.retryCount} | ${pct(r.topRetrievalScoreAttempt1)} | ${
                    r.verificationPassed ? "pass" : "flagged"
                } | ${pct(r.citationCoverage)} |`
        )
        .join("\n");

    return `# Evaluation Results

Generated by \`pnpm eval\` against the fixed evaluation corpus (\`test-data/documents/\`)
and the fixed hand-labeled query set (\`test-data/queries/eval-dataset.json\`, ${total} queries).

## Baseline vs Adaptive

| Pipeline | Accuracy |
| --- | --- |
| Baseline (retrieval + generation, no correction) | ${pct(baselineAccuracy)} |
| Adaptive (auditor + rewrite + retry + verification) | ${pct(adaptiveAccuracy)} |

Accuracy = answered correctly when answerable/poorly-phrased, or correctly
abstained when unanswerable.

## Required metrics

| Metric | Value |
| --- | --- |
| Correction success rate | ${pct(correctionSuccessRate)} (${corrected.length}/${poorlyPhrased.length} poorly-phrased queries, ${correctable.length} of which failed baseline) |
| Faithfulness rate | ${pct(faithfulnessRate)} (${answeredAdaptive.length - verificationFailures}/${answeredAdaptive.length} answered queries had zero flagged claims) |
| Abstention precision | ${pct(abstentionPrecision)} (${abstainedAdaptive.filter((r) => r.category === "unanswerable").length}/${abstainedAdaptive.length} abstentions were on genuinely unanswerable queries) |
| Citation coverage (avg) | ${pct(avgCitationCoverage)} |

## Supporting statistics

| Stat | Value |
| --- | --- |
| Average retries per query | ${avgRetries.toFixed(2)} (max allowed: 2) |
| Average top retrieval score (attempt 1) | ${pct(avgTopScoreAttempt1)} |
| Verification failures (any flagged claim) | ${verificationFailures}/${total} |
| Unanswerable queries: ${unanswerable.length}, Poorly phrased: ${poorlyPhrased.length}, Answerable: ${byCategory("answerable").length} | |

## Per-query results

| ID | Category | Baseline | Adaptive | Retries | Top score (attempt 1) | Verification | Citation coverage |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows}
`;
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
