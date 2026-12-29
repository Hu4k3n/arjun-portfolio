import portfolio from '../../data/portfolio.json';
import { buildCorpus } from './corpus.mjs';
import embedding from './embedding.json';
import { rankPassages, splitQuestion, mergeRankings } from './retrieve';

export const UNKNOWN_ANSWER = 'I couldn’t find that in Arjun’s portfolio.';
const baseUrl = `${process.env.PUBLIC_URL}/ask`;

export class PortfolioRetriever {
    index = null;
    worker = null;
    pending = new Map();
    sequence = 0;

    async loadIndex() {
        if (!this.index) {
            this.index = fetch(`${baseUrl}/index.json`)
                .then(async (response) => {
                    if (!response.ok) throw new Error(`Ask index returned HTTP ${response.status}.`);
                    const index = await response.json();
                    if (index.schemaVersion !== 1 || index.embedding?.revision !== embedding.revision
                        || index.embedding?.dtype !== embedding.dtype || !Array.isArray(index.records)) {
                        throw new Error('Ask index is incompatible with the query encoder.');
                    }
                    return index;
                })
                .catch((error) => {
                    this.index = null;
                    throw error;
                });
        }
        return this.index;
    }

    encode(question) {
        if (!this.worker) {
            this.worker = new Worker(new URL('./encoder.worker.js', import.meta.url), { type: 'module' });
            this.worker.onmessage = ({ data: { id, vector, error } }) => {
                const pending = this.pending.get(id);
                if (!pending) return;
                this.pending.delete(id);
                if (error || vector?.length !== embedding.dimensions) {
                    pending.reject(new Error(error ?? 'Unexpected embedding dimensions.'));
                } else {
                    pending.resolve(vector);
                }
            };
            this.worker.onerror = () => this.dispose();
        }

        const id = ++this.sequence;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.worker.postMessage({ id, question, baseUrl: new URL(baseUrl, window.location.href).href });
        });
    }

    async retrieve(question, { onIndex, strict = false, isCurrent = () => true } = {}) {
        let index;
        const clauses = splitQuestion(question);
        try {
            index = await this.loadIndex();
            if (!isCurrent()) return [];
            onIndex?.(index);
            const rankings = [];
            for (const clause of clauses) {
                if (!isCurrent()) return [];
                rankings.push(rankPassages(clause, index.records, await this.encode(clause)));
            }
            return mergeRankings(rankings);
        } catch (error) {
            if (strict) throw error;
            const records = index?.records ?? buildCorpus(portfolio);
            return mergeRankings(clauses.map((clause) => rankPassages(clause, records)));
        }
    }

    dispose() {
        this.worker?.terminate();
        this.worker = null;
        for (const { reject } of this.pending.values()) {
            reject(new Error('Portfolio encoder stopped.'));
        }
        this.pending.clear();
    }
}
