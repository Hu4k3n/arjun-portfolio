/* eslint-env worker */
/* eslint-disable no-restricted-globals */
import { env, pipeline } from '@huggingface/transformers';
import embedding from './embedding.json';

let encoder;
self.onmessage = async ({ data: { id, question, baseUrl } }) => {
    try {
        if (!encoder) {
            env.allowLocalModels = true;
            env.allowRemoteModels = false;
            env.localModelPath = `${baseUrl}/encoder/${embedding.revision}/`;
            env.backends.onnx.wasm.numThreads = 1;
            env.backends.onnx.wasm.wasmPaths = `${baseUrl}/ort/`;
            encoder = pipeline('feature-extraction', embedding.model, { dtype: embedding.dtype, device: 'wasm' });
            encoder.catch(() => { encoder = null; });
        }
        const extractor = await encoder;
        const result = await extractor(question, embedding);
        self.postMessage({ id, vector: result.tolist()[0] });
    } catch (error) {
        self.postMessage({ id, error: error.message });
    }
};
