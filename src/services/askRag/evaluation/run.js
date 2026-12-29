import { PortfolioRetriever } from '../client';
import { buildGroundedPrompt } from '../../webllm/prompt';
import { WebLlmEngine } from '../../webllm/engine';
import { getFixedPrompt } from './fixedPrompt';
import { cases } from './cases';

export async function runAskEvaluation(onProgress = () => {}, modelId) {
    const retrieval = new PortfolioRetriever();
    const engine = new WebLlmEngine();
    const rows = [];
    const loadStart = performance.now();
    try {
        const index = await retrieval.loadIndex();
        await engine.load(modelId, onProgress);
        const loadMs = Math.round(performance.now() - loadStart);
        for (const { question, oracle, expected, unsupported } of cases) {
            onProgress({ text: `Retrieving: ${question}` });
            const retrieved = await retrieval.retrieve(question, { strict: true });
            const handPicked = oracle.map((id) => {
                const passage = index.records.find((record) => record.id === id);
                if (!passage) throw new Error(`Missing oracle passage: ${id}`);
                return passage;
            });
            const rag = buildGroundedPrompt(question, retrieved);
            const hand = buildGroundedPrompt(question, handPicked);
            for (const [mode, prompt] of [
                ['fixed', { system: getFixedPrompt(), passages: [] }],
                ['rag', rag],
                ['hand-picked', hand],
            ]) {
                onProgress({ text: `Generating ${mode}: ${question}` });
                const start = performance.now();
                const { text, usage, promptBound } = await engine.askOnce(question, prompt.system);
                const passed = unsupported
                    ? /don.t know|not (?:known|listed|provided|mentioned|available|disclosed|specified|public)|no information|couldn.t find/i.test(text)
                    : expected.every((pattern) => pattern.test(text));
                rows.push({
                    mode, question, answer: text, passed,
                    promptTokens: usage?.prompt_tokens,
                    completionTokens: usage?.completion_tokens,
                    promptBound,
                    passages: prompt.passages.map(({ id }) => id),
                    oracle, ms: Math.round(performance.now() - start),
                });
                onProgress({ text: `${mode}: ${question}`, row: rows.at(-1) });
            }
        }
        return { modelId: engine.loadedModelId, indexBuildMs: index.buildMs, builtAt: index.builtAt, loadMs, rows };
    } finally {
        retrieval.dispose();
        await engine.dispose();
    }
}
