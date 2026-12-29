/** @jest-environment node */
import { rankPassages, splitQuestion, mergeRankings, verifiedCandidates } from './retrieve';
import { buildGroundedPrompt, buildSelectionPrompt, validatePromptBudget } from '../webllm/prompt';
import { formatVerifiedAnswers, resolveVerifiedSelection } from './answer';
import { CONTEXT_WINDOW, MAX_OUTPUT_WORDS } from '../webllm/config';

const about = { label: 'Cisco experience', section: 'about' };
const accessibility = {
    id: 'accessibility',
    title: 'Webex accessibility',
    text: 'Arjun improved VoiceOver and JAWS support.',
    aliases: ['screen readers'],
    source: about,
    vector: [1, 0],
};
const education = {
    id: 'education',
    title: 'Education at NIT Calicut',
    text: 'Arjun graduated in 2022.',
    aliases: ['study', 'college'],
    source: { label: 'NIT Calicut', section: 'about' },
    vector: [0, 1],
};

test('retrieves a semantic match even without shared question words', () => {
    expect(rankPassages('Support for assistive software?', [education, accessibility], [1, 0]))
        .toEqual([accessibility]);
});

test('interleaves separate parts of a question and keeps passage IDs unique', () => {
    expect(splitQuestion('Where did he study, and where does he work?'))
        .toEqual(['Where did he study', 'where does he work?']);
    expect(mergeRankings([[education, accessibility], [accessibility, education]]))
        .toEqual([education, accessibility]);
});

test('bounds evidence and excludes an oversized passage without losing the following relevant record', () => {
    const question = 'How did he improve Webex accessibility?';
    const huge = { ...education, text: '🙂'.repeat(CONTEXT_WINDOW) };
    const { system, passages } = buildGroundedPrompt(question, [huge, accessibility]);
    expect(passages).toEqual([accessibility]);
    expect(system).toContain('[1] Webex accessibility');
    expect(system).toContain(`one short, direct sentence of at most ${MAX_OUTPUT_WORDS} words`);
    expect(validatePromptBudget(system, question)).toBeLessThan(CONTEXT_WINDOW);
    expect(() => validatePromptBudget(huge.text, question)).toThrow(/context budget/);
});

test('the model can only select an offered answer ID', () => {
    const candidate = { id: 'accessibility', answer: accessibility.text, sources: [about] };
    expect(buildSelectionPrompt([candidate]).grammar).toBe('root ::= "1"');
    expect(resolveVerifiedSelection(' 1 ', [candidate])).toBe(candidate);
    expect(resolveVerifiedSelection('2', [candidate])).toBeNull();
    expect(resolveVerifiedSelection('1. Made-up answer.', [candidate])).toBeNull();
});

test('shared employer names cannot qualify an unsupported question', () => {
    const record = { ...accessibility, answer: accessibility.text, aliases: ['Cisco', 'screen readers'] };
    const catalog = new Map([[record.id, record]]);
    expect(verifiedCandidates('What was his salary at Cisco?', [record], catalog)).toEqual([]);
    expect(verifiedCandidates('When did he test VoiceOver?', [record], catalog)).toEqual([]);
    expect(verifiedCandidates('How did he make Webex easier to use with a screen reader?', [record], catalog))
        .toEqual([{ id: record.id, answer: accessibility.text, sources: [about] }]);
});

test('generic question words do not block a specific tool answer', () => {
    const sap = {
        id: 'sap',
        title: 'SAP internship',
        text: 'Arjun worked on automation testing at SAP.',
        aliases: ['internship'],
        answer: 'Arjun used Selenium and Java for automation testing at SAP.',
        source: { label: 'SAP', section: 'about' },
    };
    const question = 'What tools did he use for automation testing at SAP?';
    expect(verifiedCandidates(question, [sap], new Map([[sap.id, sap]])))
        .toEqual([{ id: sap.id, answer: sap.answer, sources: [sap.source] }]);
});

test('keeps verified text and sources together within the word limit', () => {
    const long = Array(MAX_OUTPUT_WORDS).fill('word').join(' ');
    expect(formatVerifiedAnswers([
        { answer: accessibility.text, sources: [about] },
        { answer: long, sources: [education.source] },
    ])).toEqual({ text: accessibility.text, sources: [about] });
});
