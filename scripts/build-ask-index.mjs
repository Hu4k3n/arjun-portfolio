import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { access, copyFile, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';
import { buildCorpus, embeddingText } from '../src/services/askRag/corpus.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const portfolio = JSON.parse(await read('src/data/portfolio.json'));
const embedding = JSON.parse(await read('src/services/askRag/embedding.json'));
const records = buildCorpus(portfolio);
const schemaVersion = 1;
const sourceHash = createHash('sha256')
    .update(JSON.stringify({ schemaVersion, embedding, records: records.map((record) => [record, embeddingText(record)]) }))
    .digest('hex');
const publicDir = path.join(root, 'public/ask');
const indexPath = path.join(publicDir, 'index.json');
const modelDir = path.join(publicDir, 'encoder', embedding.revision, embedding.model);
const ortDir = path.join(publicDir, 'ort');
const modelFiles = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];

async function writeAtomic(file, contents) {
    await mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await writeFile(temporary, contents);
    await rename(temporary, file);
}

function exists(file) {
    return access(file).then(() => true, () => false);
}

const require = createRequire(import.meta.url);
const fromTransformers = createRequire(require.resolve('@huggingface/transformers'));
const ortDist = path.dirname(fromTransformers.resolve('onnxruntime-web'));
const ortFiles = (await readdir(ortDist)).filter((file) => /^ort-wasm-simd-threaded\.jsep\.(mjs|wasm)$/.test(file));
if (ortFiles.length !== 2) {
    throw new Error('Expected the installed ONNX Runtime Web WASM and module loader.');
}

const index = await readFile(indexPath, 'utf8').then(JSON.parse, () => null);
const assetPaths = [
    ...modelFiles.map((file) => path.join(modelDir, file)),
    ...ortFiles.map((file) => path.join(ortDir, file)),
];
const fresh = index?.sourceHash === sourceHash && (await Promise.all(assetPaths.map(exists))).every(Boolean);
if (fresh) {
    console.log(`Ask index ready (${records.length} passages, built in ${index.buildMs} ms).`);
} else {
    if (process.argv.includes('--check')) {
        throw new Error('Ask index or encoder assets are stale. Run npm run ask:index.');
    }
    const started = performance.now();
    if (new Set(records.map(({ id }) => id)).size !== records.length) {
        throw new Error('Duplicate Ask index passage IDs.');
    }
    for (const file of modelFiles) {
        const target = path.join(modelDir, file);
        if (await exists(target)) continue;
        const url = `https://huggingface.co/${embedding.model}/resolve/${embedding.revision}/${file}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
        if (!response.ok) throw new Error(`Could not download ${file} (HTTP ${response.status}).`);
        await writeAtomic(target, Buffer.from(await response.arrayBuffer()));
    }
    await mkdir(ortDir, { recursive: true });
    await Promise.all(ortFiles.map((file) => copyFile(path.join(ortDist, file), path.join(ortDir, file))));
    env.localModelPath = path.join(publicDir, 'encoder', embedding.revision);
    env.allowRemoteModels = false;
    const encoder = await pipeline('feature-extraction', embedding.model, { device: 'cpu', dtype: embedding.dtype });
    try {
        for (let start = 0; start < records.length; start += 8) {
            const batch = records.slice(start, start + 8);
            const output = await encoder(batch.map(embeddingText), embedding);
            output.tolist().forEach((vector, offset) => {
                const norm = Math.hypot(...vector);
                if (vector.length !== embedding.dimensions || !Number.isFinite(norm) || Math.abs(norm - 1) > 0.01) {
                    throw new Error(`Invalid embedding for ${batch[offset].id}.`);
                }
                batch[offset].vector = vector;
            });
        }
    } finally {
        await encoder.dispose();
    }
    const buildMs = Math.round(performance.now() - started);
    await writeAtomic(indexPath, JSON.stringify({ schemaVersion, sourceHash, embedding, buildMs, builtAt: new Date().toISOString(), records }));
    console.log(`Built Ask index with ${records.length} passages in ${buildMs} ms.`);
}
