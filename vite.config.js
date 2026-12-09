import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

// dev-only: lets the in-app renderer save stills into ./renders (accepted from this Mac only)
const saveRenders = {
  name: 'save-renders',
  configureServer(server) {
    server.middlewares.use('/__save-render', (req, res) => {
      const ip = req.socket.remoteAddress || ''
      if (req.method !== 'POST' || !/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(ip)) { res.statusCode = 403; return res.end() }
      const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'render').replace(/[^a-z0-9_-]/gi, '').slice(0, 60) || 'render'
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => {
        const dir = path.resolve('renders')
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.concat(chunks))
        res.end('saved')
      })
    })
  },
}

export default defineConfig({
  base: './',
  plugins: [react(), saveRenders],
  server: { port: 5320, strictPort: true, host: true }, // host: true → reachable from phones on the same Wi-Fi
  preview: { port: 5321, host: true },
  worker: { format: 'es' },
})
