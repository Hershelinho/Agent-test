import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { getActiveProvider, listProviderDescriptors } from './providers/registry.js'
import type { AiRequest } from './types.js'

const app = express()
const PORT = Number(process.env.PORT) || 8787

app.use(cors())
app.use(express.json({ limit: '25mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/ai/providers', (_req, res) => {
  res.json(listProviderDescriptors())
})

app.post('/api/ai/run', async (req, res) => {
  const body = req.body as Partial<AiRequest>
  if (!body || typeof body.kind !== 'string' || typeof body.context !== 'string') {
    res.status(400).json({ error: 'Invalid request: "kind" and "context" are required.' })
    return
  }

  const provider = getActiveProvider()
  const start = Date.now()
  try {
    const output = await provider.run(body as AiRequest)
    res.json({
      kind: body.kind,
      output,
      providerId: provider.descriptor.id,
      tookMs: Date.now() - start,
    })
  } catch (err) {
    console.error('AI request failed', err)
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI provider request failed.' })
  }
})

app.listen(PORT, () => {
  const provider = getActiveProvider()
  console.log(`PDF Studio AI backend listening on http://localhost:${PORT}`)
  console.log(`Active AI provider: ${provider.descriptor.label} (${provider.descriptor.id})`)
})
