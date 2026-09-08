# Forge UI

A local-first UX/UI design studio for generating React code directly into VS Code.

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The local bridge runs on `127.0.0.1:8787` and writes generated output to `src/generated/StudioDashboard.tsx`.

For model-powered generation, install [Ollama](https://ollama.com), then run:

```bash
ollama run qwen2.5-coder
```

Without Ollama, Forge still writes the deterministic preview component so the workflow remains usable offline.
