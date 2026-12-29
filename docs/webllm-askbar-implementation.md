# Ask Bar architecture

Ask Bar uses a static vector index and two browser workers. The encoder retrieves candidate passages for unfamiliar questions. WebLLM can select a verified answer by number. The app displays the stored answer and its source. Direct lookups and unsupported requests can skip the model.

## Data and build

- Edit public profile, education, experience, and project facts in `src/data/portfolio.json`. The profile and About sections read the same data through `src/packages/utils/constant.js`.
- `src/services/askRag/corpus.mjs` turns entries into short, independently citable passages. Keep aliases for exact product names, acronyms, and common question terms.
- `npm run ask:index` uses the pinned MiniLM ONNX encoder to build normalized 384-dimensional vectors. The generated `public/ask/index.json` contains a content hash, encoder configuration, build timestamp and duration, passages, and vectors. The builder stages the matching tokenizer, weights, and ONNX WebAssembly assets. It reuses the index when the content hash and required assets match. The first build downloads the pinned encoder. Both `npm run build` and `npm run dev` run this step automatically.
- CRA serves the generated assets under `PUBLIC_URL/ask/`. Model assets load on demand. The loading panel shows elapsed time for the current phase and the duration of the last index build. The index build timestamp is available on hover.

## Requests and context

`src/services/askRag` ranks exact terms and embedding similarity. It limits selection to verified answers that cover the question’s substantive terms. Explicit requests for dates, places, and quantities rely on the structured lookup. A company mention alone cannot qualify an unrelated fact. Compound questions can combine verified answers from separate clauses.

WebLLM receives at most four numbered answers per clause and a grammar that only accepts one offered ID. Selection reserves four completion tokens in the 4,096-token context. If the model is unavailable or the selection is invalid, the app uses the best verified match. If there is no eligible answer, it returns a scoped unknown response. The browser renders sources and the clickable follow-up email separately, and keeps answer text within 30 words. The worker is reused across asks and its chat state is reset after each completion.


## Verified-answer UI rerun

The actual Ask Bar passed all seven questions from the original fixture. It answered three direct lookups, selected verified answers for SAP automation, Webex accessibility, and Response Guard, and returned the unknown response for salary without invoking WebLLM. The longest displayed answer was 21 words. Each reply included the follow-up mail link, and the field retained its 150-character limit.

## Earlier free-form benchmark

The opt-in comparison harness uses the same questions and generation settings in three modes. **Fixed** uses the original biography prompt. **RAG** uses the browser encoder shortlist. **Hand-picked** uses the same grounded prompt as RAG with expected passages selected ahead of time. Unsupported questions use an empty hand-picked evidence set. The comparison reports raw answers, selected passage IDs, expected passage IDs, token usage, timing, and checks for expected answer details.

Start the local preview with `REACT_APP_ASK_EVAL=1 npm run dev`. After opening the preview, run `await window.runAskEvaluation(console.log)` in the browser console. To choose another WebLLM variant of the same model, pass its model ID as the second argument. The benchmark hook is included only in builds with the evaluation flag.

Run the targeted tests with `CI=true npm test -- --watchAll=false --runInBand src/services/askRag src/services/webllm`, and check the generated index with `npm run ask:index -- --check`.

### Measured comparison

All 21 completions ran in Chrome’s WebLLM worker with the same SmolLM2 360M float32-compatible model. The float16 model loaded on the AMD adapter, but that adapter lost its WebGPU device during the first completion. Index generation took 0.954 seconds with the encoder assets already present. The cached answer model loaded in 3.96 seconds on the benchmark adapter.

| Prompt | Expected details matched | Mean prompt tokens | Largest prompt plus completion |
| --- | ---: | ---: | ---: |
| Fixed biography | 2 of 7 | 614 | 681 |
| Browser RAG | 4 of 7 | 256 | 347 |
| Hand-picked passages | 3 of 7 | 157 | 249 |

The automated check looks for expected facts. It can pass an answer that also adds unsupported details. RAG included every hand-picked passage for the six supported questions, including both passages for the combined education and work question. The model still missed Response Guard even with the hand-picked passage, invented extra SAP tools, and invented a salary with each prompt. The screen-reader reply reproduced answer instructions and a partial list of evidence. None of the seven RAG replies supplied valid trailing citations. The UI’s citation check rejects those replies and uses its fallback instead.
