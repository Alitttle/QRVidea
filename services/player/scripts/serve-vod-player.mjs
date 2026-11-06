import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../packages/vod/dist', import.meta.url)))
const port = 10401
const host = '127.0.0.1'
const entry = join(root, 'vod-player.min.js')

const types = {
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
}

if (!existsSync(entry)) {
  console.error(`Missing ${entry}. Run pnpm --filter @kingsway/vod-player build:test first.`)
  process.exit(1)
}

const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname)
  const file = normalize(join(root, pathname))
  if (!file.startsWith(root)) {
    res.writeHead(403).end()
    return
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('not found')
    return
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache'
  })
  createReadStream(file).pipe(res)
})

server.on('error', (error) => {
  if (error && error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use.`)
    process.exit(1)
  }
  throw error
})

server.listen(port, host, () => {
  console.log(`Player script: http://${host}:${port}/vod-player.min.js`)
})
