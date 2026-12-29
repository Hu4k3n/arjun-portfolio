import {
    CHAT_TEMPERATURE,
    CONTEXT_WINDOW,
    DEFAULT_MODEL_ID,
    F32_MODEL_ID,
    MAX_TOKENS,
    isWebGpuSupported,
} from './config';
import { validatePromptBudget } from './prompt';

/**
 * Owns one WebLLM worker + engine for a load cycle.
 * Single-turn only: each streamReply sends system + current question.
 *
 * Avoid calling interruptGenerate when idle — WebLLM can leave the engine
 * stuck so the next completion returns empty (mlc-ai/web-llm#447).
 */
export class WebLlmEngine {
    constructor() {
        this.engine = null;
        this.worker = null;
        this.loadedModelId = null;
        this.disposed = false;
        this.loadChain = Promise.resolve();
        this.onProgress = null;
        /** True while a completions stream is active. */
        this.generating = false;
    }

    load(modelId, onProgress) {
        this.onProgress = onProgress ?? null;

        this.loadChain = this.loadChain
            .catch(() => undefined)
            .then(() => this.#loadModel(modelId));

        return this.loadChain;
    }

    async #loadModel(modelId) {
        if (this.disposed) {
            return;
        }

        if (!isWebGpuSupported()) {
            throw new Error('WebGPU is not supported in this browser.');
        }

        if (!modelId) {
            const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
            if (!adapter) throw new Error('No WebGPU adapter is available.');
            modelId = adapter.features.has('shader-f16') ? DEFAULT_MODEL_ID : F32_MODEL_ID;
        }

        const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');

        if (this.disposed) {
            return;
        }

        const initProgressCallback = (report) => {
            if (this.onProgress) {
                this.onProgress({
                    text: report.text,
                    progress: report.progress,
                });
            }
        };

        if (!this.engine) {
            this.worker = new Worker(new URL('./worker.js', import.meta.url), {
                type: 'module',
            });
            try {
                this.engine = await CreateWebWorkerMLCEngine(this.worker, modelId, {
                    initProgressCallback,
                }, { context_window_size: CONTEXT_WINDOW });
            } catch (error) {
                try {
                    this.worker.terminate();
                } catch {
                    // ignore
                }
                this.worker = null;
                throw error;
            }
        } else {
            this.interrupt();
            this.engine.setInitProgressCallback?.(initProgressCallback);
            await this.engine.reload(modelId, { context_window_size: CONTEXT_WINDOW });
        }

        if (this.disposed) {
            await this.#tearDown();
            return;
        }

        this.loadedModelId = modelId;
    }

    async askOnce(question, system, options = {}) {
        if (!this.engine || this.disposed || this.generating) {
            throw new Error('Model is unavailable.');
        }
        const promptBound = validatePromptBudget(system, question);
        this.generating = true;
        try {
            const result = await this.engine.chat.completions.create({
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: question },
                ],
                temperature: CHAT_TEMPERATURE,
                max_tokens: options.maxTokens ?? MAX_TOKENS,
                ...(options.grammar && { response_format: { type: 'grammar', grammar: options.grammar } }),
                stream: false,
            });
            return {
                text: result.choices[0]?.message.content?.trim() ?? '',
                usage: result.usage,
                promptBound,
            };
        } finally {
            try {
                await this.engine?.resetChat?.();
            } finally {
                this.generating = false;
            }
        }
    }

    interrupt() {
        if (!this.generating) {
            return;
        }
        try {
            this.engine?.interruptGenerate?.();
        } catch {
            // Ignore interrupt races during dispose.
        }
    }

    async dispose() {
        this.disposed = true;
        this.onProgress = null;
        this.interrupt();
        await this.#tearDown();
    }

    async #tearDown() {
        const engine = this.engine;
        const worker = this.worker;
        this.engine = null;
        this.worker = null;
        this.loadedModelId = null;

        try {
            await engine?.unload?.();
        } catch {
            // Ignore unload errors during teardown.
        }

        try {
            worker?.terminate?.();
        } catch {
            // Ignore terminate errors.
        }
    }
}
