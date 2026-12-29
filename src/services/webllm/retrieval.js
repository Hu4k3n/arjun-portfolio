import { MAX_OUTPUT_WORDS } from './config';
import { countWords } from './guards';
import { getPortfolioFacts, portfolioOverviews } from './portfolioFacts';

export const UNKNOWN_ANSWER = 'I couldn’t find that in Arjun’s portfolio. Try asking about his work, education, skills, or contact details.';

const filler = new Set(
    'a an the of to at in on from for with me i about please can could would you your he him his arjun syam s is are was were has have had does did what which tell show see give share find get any some'.split(' '),
);

function tokens(text) {
    return text.normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[’']s\b/g, '')
        .match(/[a-z0-9]+/g) ?? [];
}

function index(record) {
    const topics = record.topics.map(tokens);
    return { ...record, topics, vocabulary: new Set([...topics.flat(), ...tokens(record.qualifiers)]) };
}

function match(query, records) {
    const words = query.filter((word) => !filler.has(word));
    if (!query.length) {
        return [];
    }

    const phrase = ` ${query.join(' ')} `;
    const scored = records.map((record) => {
        const score = words.every((word) => record.vocabulary.has(word))
            ? Math.max(0, ...record.topics.map((topic) =>
                phrase.includes(` ${topic.join(' ')} `) ? topic.length : 0))
            : 0;
        return { record, score };
    });
    const highest = Math.max(0, ...scored.map(({ score }) => score));
    return scored.filter(({ score }) => score > 0 && score === highest).map(({ record }) => record);
}

export function retrievePortfolioAnswer(question) {
    const facts = getPortfolioFacts().map(index);
    const overviews = portfolioOverviews.map(index);
    const query = tokens(question);
    const overview = match(query, overviews)[0];
    if (overview) {
        const candidates = overview.ids.map((id) => facts.find((fact) => fact.id === id).answer);
        return { answer: formatAnswers(candidates.slice(0, 2)), candidates, candidateIds: overview.ids, factIds: overview.ids.slice(0, 2) };
    }

    // Match a whole phrase first so a conjunction inside a supported topic stays intact.
    const exact = match(query, facts);
    if (exact.length === 1) {
        return { answer: exact[0].answer, factIds: [exact[0].id] };
    }

    const clauses = question.split(/,?\s+(?:and|as well as)\s+|[?;]+\s*|,\s*/i).filter((clause) => tokens(clause).length);
    const matches = clauses.map((clause) => match(tokens(clause), facts));
    const matched = matches.filter((items) => items.length === 1).map(([fact]) => fact);
    const answers = matched.map(({ answer }) => answer);
    if (!answers.length) {
        return { answer: UNKNOWN_ANSWER };
    }
    if (matches.some((items) => items.length !== 1)) {
        answers.push('I couldn’t find the other detail in the portfolio.');
    }
    const answer = formatAnswers([...new Set(answers)]);
    return { answer, factIds: matched.filter((fact) => answer.split('\n').includes(fact.answer)).map(({ id }) => id) };
}

function formatAnswers(answers) {
    const included = [];
    let words = 0;
    for (const answer of answers) {
        const length = countWords(answer);
        if (words + length > MAX_OUTPUT_WORDS) {
            break;
        }
        included.push(answer);
        words += length;
    }
    return included.join('\n');
}

/** A model reply can only select supplied answers by number. */
export function resolveOverview(selection, { answer, candidates }) {
    const value = selection.trim();
    if (!/^[1-9]\d*(?:\s*,\s*[1-9]\d*)?$/.test(value)) {
        return answer;
    }
    const ids = [...new Set(value.split(',').map(Number))];
    if (ids.some((id) => id > candidates.length)) {
        return answer;
    }
    return formatAnswers(ids.map((id) => candidates[id - 1])) || answer;
}
