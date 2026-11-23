import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { api } from './api.js'

const root = resolve('dist')
await stat(resolve(root, 'index.html'))
const types = { '.html':'text/html', '.png':'image/png', '.svg':'image/svg+xml', '.pdf':'application/pdf', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2' }
const server = createServer((req,res) => api(req,res,async () => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return }
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    const file = resolve(root, '.' + (['/','/admin','/admin/'].includes(path) ? '/index.html' : path))
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw Error()
    res.writeHead(200,{ 'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff' })
    if (req.method === 'HEAD') res.end()
    else createReadStream(file).on('error',() => res.destroy()).pipe(res)
  } catch { res.writeHead(404).end() }
}))
server.listen(process.env.PORT || 3000, () => console.log('Portfolio listening on port ' + server.address().port))
