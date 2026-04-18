import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const port = Number(process.env.PORT || 4173)

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}

function send404(res, pathName) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end(`Not found: ${pathName}`)
}

createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `127.0.0.1:${port}`}`)
  const relativePath = decodeURIComponent(url.pathname === '/' ? '/tests/index.html' : url.pathname)
  const candidate = normalize(join(root, relativePath))

  if (!candidate.startsWith(root)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Forbidden')
    return
  }

  let filePath = candidate
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = join(filePath, 'index.html')
  }

  if (!existsSync(filePath)) {
    send404(res, relativePath)
    return
  }

  const ext = extname(filePath)
  res.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': contentTypes[ext] || 'application/octet-stream',
  })
  createReadStream(filePath).pipe(res)
}).listen(port, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${port}/`)
  console.log(`Public demo: http://127.0.0.1:${port}/tests/index.html`)
  console.log(`Browser tests: http://127.0.0.1:${port}/browser-test.html`)
})
