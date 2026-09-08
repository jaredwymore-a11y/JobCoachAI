import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const port = 8787

function respond(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
  response.end(JSON.stringify(body))
}

const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') return respond(response, 204, {})
  if (request.method !== 'POST' || request.url !== '/api/generate') return respond(response, 404, { error: 'Not found' })
  let body = ''
  for await (const chunk of request) body += chunk
  try {
    const payload = JSON.parse(body)
    const outputDir = join(root, 'src', 'generated')
    await mkdir(outputDir, { recursive: true })
    const filePath = join(outputDir, 'StudioDashboard.tsx')
    let generated = payload.code || ''
    let model = 'local-preview'
    try {
      const ollamaResponse = await fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'qwen2.5-coder', prompt: `Improve this React component based on: ${payload.prompt}\nReturn only TSX.\n${payload.code}`, stream: false }),
        signal: AbortSignal.timeout(1200),
      })
      if (ollamaResponse.ok) {
        const result = await ollamaResponse.json()
        if (result.response?.trim()) { generated = result.response; model = 'qwen2.5-coder' }
      }
    } catch { /* Ollama is optional; the deterministic preview is still written. */ }
    await writeFile(filePath, generated, 'utf8')
    respond(response, 200, { saved: true, path: 'src/generated/StudioDashboard.tsx', model })
  } catch (error) {
    respond(response, 400, { error: error instanceof Error ? error.message : 'Unable to generate' })
  }
})

server.listen(port, '127.0.0.1', () => console.log(`Forge local bridge listening on http://127.0.0.1:${port}`))
