import { MAX_OUTPUT_WORDS } from '../webllm/config';
import { countWords } from '../webllm/guards';

const STOP_WORDS = new Set(
    'a an the and or of to at for from in on with by it is are was were has have had he his him arjun syam i me you can could did do does what when where how which who tell about'.split(' '),
);

function terms(text) {
    return (text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[a-z0-9]+/g) ?? [])
        .filter((word) => !STOP_WORDS.has(word))
        .map((word) => word.length > 4 ? word.replace(/(?:ies|ing|ed|s)$/, (suffix) => suffix === 'ies' ? 'y' : '') : word);
}

export function rankPassages(question, records, vector, limit = 4) {
    const query = [...new Set(terms(question))];
    const indexed = records.map((record) => ({
        record,
        title: new Set(terms([record.title, ...record.aliases].join(' '))),
        body: new Set(terms(record.text)),
    }));
    const weights = new Map(query.map((term) => {
        const frequency = indexed.filter(({ title, body }) => title.has(term) || body.has(term)).length;
        return [term, Math.log(1 + indexed.length / (1 + frequency))];
    }));

    const scored = indexed.map(({ record, title, body }) => {
        const lexical = query.reduce((score, term) =>
            score + weights.get(term) * (title.has(term) ? 2 : Number(body.has(term))), 0);
        const semantic = vector && record.vector?.length === vector.length
            ? record.vector.reduce((score, value, index) => score + value * vector[index], 0)
            : 0;
        return { record, lexical, semantic };
    });

    const lexical = scored.filter((result) => result.lexical > 0).sort((a, b) => b.lexical - a.lexical);
    const semantic = scored.filter((result) => result.semantic >= 0.32).sort((a, b) => b.semantic - a.semantic);
    const ranks = new Map();
    for (const list of [lexical, semantic]) {
        list.slice(0, 8).forEach((result, rank) => {
            ranks.set(result, (ranks.get(result) ?? 0) + 1 / (8 + rank));
        });
    }
    return [...ranks]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([result]) => result.record);
}

export function splitQuestion(question) {
    return question.split(/,?\s+(?:and|also)\s+(?=(?:what|where|when|who|how|does|did|is|was)\b)/i).slice(0, 4);
}

export function mergeRankings(rankings, limit = 4) {
    const results = new Map();
    for (let rank = 0; rank < limit && results.size < limit; rank += 1) {
        for (const ranking of rankings) {
            const passage = ranking[rank];
            if (passage && !results.has(passage.id) && results.size < limit) {
                results.set(passage.id, passage);
            }
        }
    }
    return [...results.values()];
}

const taskWords = new Set(
    terms('build built make made easier use used tools help improve feature project know now work works'),
);

export function verifiedCandidates(question, ranked, records) {
    const keyTerms = [...new Set(terms(question))].filter((term) => !taskWords.has(term));
    if (!keyTerms.length || /\b(?:when|where|how (?:much|many|long)|what (?:year|date))\b/i.test(question)) return [];
    return ranked.flatMap(({ id }) => {
        const record = records.get(id);
        if (!record?.answer || countWords(record.answer) > MAX_OUTPUT_WORDS) return [];
        const evidence = new Set(terms([record.title, record.text, ...record.aliases].join(' ')));
        return keyTerms.every((term) => evidence.has(term))
            ? [{ id, answer: record.answer, sources: [record.source] }]
            : [];
    });
}
