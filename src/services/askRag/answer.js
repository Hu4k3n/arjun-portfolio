import { MAX_OUTPUT_WORDS } from '../webllm/config';
import { countWords } from '../webllm/guards';

export function resolveVerifiedSelection(selection, candidates) {
    if (!/^[1-4]$/.test(selection.trim())) return null;
    return candidates[Number(selection) - 1] ?? null;
}

export function formatVerifiedAnswers(entries) {
    const included = [];
    let words = 0;
    for (const entry of entries) {
        if (!entry || included.some(({ answer }) => answer === entry.answer)) continue;
        const length = countWords(entry.answer);
        if (!length || words + length > MAX_OUTPUT_WORDS) continue;
        included.push(entry);
        words += length;
    }
    const sources = included.flatMap(({ sources = [] }) => sources);
    return {
        text: included.map(({ answer }) => answer).join('\n'),
        sources: sources.filter((source, index) =>
            sources.findIndex((item) => item.section === source.section && item.entryId === source.entryId) === index),
    };
}
