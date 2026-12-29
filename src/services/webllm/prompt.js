import { CONTEXT_WINDOW, MAX_OUTPUT_WORDS, MAX_TOKENS } from './config';

export const UNKNOWN_MODEL_ANSWER = 'I don’t know from the portfolio.';
const templateReserve = 128;
const evidenceBytes = 1152;
const encoder = new TextEncoder();
const byteLength = (value) => encoder.encode(value).length;

export function buildGroundedPrompt(question, passages) {
    const instructions = [
        'Answer the question about Arjun Syam using only the portfolio facts below.',
        `If the facts do not answer the question, reply exactly: "${UNKNOWN_MODEL_ANSWER}"`,
        `Give one short, direct sentence of at most ${MAX_OUTPUT_WORDS} words. Skip explanations.`,
        'After the answer, cite the fact numbers you used, for example [1] or [1][2].',
    ].join('\n');
    const selected = [];
    const evidence = [];
    const limit = Math.min(evidenceBytes,
        CONTEXT_WINDOW - MAX_TOKENS - templateReserve - byteLength(question) - byteLength(instructions));
    for (const passage of passages.slice(0, 4)) {
        const line = `[${selected.length + 1}] ${passage.title}: ${passage.text}`;
        if (byteLength([...evidence, line].join('\n')) <= limit) {
            selected.push(passage);
            evidence.push(line);
        }
    }
    return {
        system: [instructions, ...evidence].join('\n'),
        passages: selected,
    };
}

/** SmolLM2 uses byte-level BPE. A UTF-8 byte per token plus template overhead is a conservative cap. */
export function validatePromptBudget(system, question) {
    const bound = byteLength(system) + byteLength(question) + templateReserve + MAX_TOKENS;
    if (bound > CONTEXT_WINDOW) {
        throw new Error(`Prompt exceeds the configured ${CONTEXT_WINDOW}-token context budget.`);
    }
    return bound;
}

export function buildSelectionPrompt(candidates) {
    const options = candidates.map(({ answer }, index) => `${index + 1}. ${answer}`);
    return {
        system: ['Choose the verified answer that best matches the question. Output only its number.', ...options].join('\n'),
        grammar: `root ::= ${options.map((_, index) => `"${index + 1}"`).join(' | ')}`,
    };
}
