import { useCallback, useEffect, useRef, useState } from 'react';
import portfolio from '../data/portfolio.json';
import { formatVerifiedAnswers, resolveVerifiedSelection } from '../services/askRag/answer';
import { buildCorpus } from '../services/askRag/corpus.mjs';
import { splitQuestion, verifiedCandidates } from '../services/askRag/retrieve';
import { PortfolioRetriever, UNKNOWN_ANSWER } from '../services/askRag/client';
import { isWebGpuSupported, MAX_SELECTION_TOKENS } from '../services/webllm/config';
import { validateQuestion } from '../services/webllm/guards';
import { buildSelectionPrompt } from '../services/webllm/prompt';
import { retrievePortfolioAnswer, UNKNOWN_ANSWER as LEXICAL_UNKNOWN } from '../services/webllm/retrieval';

const records = new Map(buildCorpus(portfolio).map((record) => [record.id, record]));
const unknown = { text: UNKNOWN_ANSWER, sources: [] };

function sourceForFact(id) {
    const sourceId = {
        name: 'bio',
        linkedin: 'linkedIn',
        'current-role': 'cisco',
        'cisco-start': 'cisco',
        'sap-duration': 'sap',
        college: 'nit-calicut',
        degree: 'nit-calicut',
        graduation: 'nit-calicut',
        grade: 'nit-calicut',
        'college-activities': 'nit-calicut.activities',
        hometown: 'location',
    }[id] ?? id;
    return (records.get(sourceId) ?? records.get(`cisco.${sourceId}`))?.source;
}

export function useAskLlm() {
    const engineRef = useRef(null);
    const loadRef = useRef(null);
    const retrievalRef = useRef(null);
    const askIdRef = useRef(0);
    const [status, setStatus] = useState('idle');
    const [loadProgress, setLoadProgress] = useState(null);
    const [indexTiming, setIndexTiming] = useState(null);

    const cancel = useCallback(() => {
        askIdRef.current += 1;
        engineRef.current?.interrupt();
    }, []);

    useEffect(() => () => {
        cancel();
        const engine = engineRef.current;
        engineRef.current = null;
        loadRef.current = null;
        retrievalRef.current?.dispose();
        retrievalRef.current = null;
        void engine?.dispose();
    }, [cancel]);

    const ask = useCallback(async (rawQuestion) => {
        const validated = validateQuestion(rawQuestion);
        if (!validated.ok) throw new Error(validated.error);
        const { question } = validated;
        const id = ++askIdRef.current;
        const isCurrent = () => id === askIdRef.current;

        const lexical = retrievePortfolioAnswer(question);
        const hasDirectAnswer = lexical.answer !== LEXICAL_UNKNOWN;
        let fallback = hasDirectAnswer ? formatVerifiedAnswers([{
            answer: lexical.answer,
            sources: (lexical.factIds ?? []).map(sourceForFact).filter(Boolean),
        }]) : unknown;
        if (hasDirectAnswer && !lexical.candidates) return fallback;

        try {
            const clauses = lexical.candidates ? [question] : splitQuestion(question);
            let choices;
            if (lexical.candidates) {
                choices = [lexical.candidates.slice(0, 4).map((answer, index) => {
                    const source = sourceForFact(lexical.candidateIds[index]);
                    return { answer, sources: source ? [source] : [] };
                })];
            } else {
                setStatus('retrieving');
                setLoadProgress(null);
                retrievalRef.current ??= new PortfolioRetriever();
                const passages = await retrievalRef.current.retrieve(question, {
                    onIndex: ({ buildMs, builtAt }) => {
                        if (isCurrent()) setIndexTiming({ buildMs, builtAt });
                    },
                    isCurrent,
                });
                if (!isCurrent() || !passages.length) return fallback;
                choices = clauses.map((clause) => verifiedCandidates(clause, passages, records));
            }
            const groups = choices.filter((candidates) => candidates.length);
            if (!groups.length) return fallback;
            const missing = groups.length < choices.length ? { answer: 'I couldn’t find the other detail.' } : null;
            if (!hasDirectAnswer) fallback = formatVerifiedAnswers([...groups.map(([top]) => top), missing]);
            if (!isWebGpuSupported() || engineRef.current?.generating) return fallback;

            if (!loadRef.current) {
                const load = (async () => {
                    const { WebLlmEngine } = await import('../services/webllm/engine');
                    if (!isCurrent()) throw new Error('cancelled');
                    engineRef.current ??= new WebLlmEngine();
                    const engine = engineRef.current;
                    await engine.load(undefined, ({ progress }) => {
                        if (engineRef.current === engine) setLoadProgress(progress);
                    });
                    if (engineRef.current === engine) setLoadProgress(null);
                    return engine;
                })();
                loadRef.current = load;
                load.catch(() => {
                    if (loadRef.current === load) loadRef.current = null;
                });
            }

            setStatus(engineRef.current?.loadedModelId ? 'replying' : 'loading');
            const engine = await loadRef.current;
            if (!isCurrent() || engine.generating || engine.disposed) return fallback;
            setStatus('replying');
            const selected = [];
            for (const [index, candidates] of choices.entries()) {
                if (!isCurrent()) return fallback;
                if (!candidates.length) continue;
                const { system, grammar } = buildSelectionPrompt(candidates);
                const { text } = await engine.askOnce(clauses[index], system, {
                    maxTokens: MAX_SELECTION_TOKENS,
                    grammar,
                });
                selected.push(resolveVerifiedSelection(text, candidates) ?? candidates[0]);
            }
            return formatVerifiedAnswers([...selected, missing]);
        } catch {
            return fallback;
        } finally {
            if (isCurrent()) {
                setStatus('idle');
                setLoadProgress(null);
            }
        }
    }, []);

    return { ask, cancel, status, loadProgress, indexTiming };
}
