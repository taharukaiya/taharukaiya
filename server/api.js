import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defaults, validate } from '../src/data/content.js'

export const directory = resolve(process.env.PORTFOLIO_DATA_DIR || '.portfolio-private')
const file = join(directory, 'portfolio.json')
const sessions = new Map()
const attempts = new Map()
const digest = value => createHash('sha256').update(value).digest()
function secret() {
  if (process.env.ADMIN_PASSWORD) return digest(process.env.ADMIN_PASSWORD)
  try { return Buffer.from(readFileSync(join(directory,'admin.sha256'),'utf8').trim(), 'hex') }
  catch (error) { if (error.code === 'ENOENT') return null; throw error }
}
function current() {
  try { return JSON.parse(readFileSync(file, 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return { revision: 0, content: defaults }; throw error }
}
async function body(req) {
  let bytes = 0
  const chunks = []
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > 1024 * 1024) throw Object.assign(Error('Content is too large.'), { status: 413 })
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) }
  catch { throw Object.assign(Error('Invalid request.'), { status: 400 }) }
}
export async function api(req, res, next) {
  const path = req.url.split('?')[0]
  if (!path.startsWith('/api/')) return next()
  const reply = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  try {
    const token = /(?:^|; *)portfolio_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1]
    const session = sessions.get(token)
    const authenticated = Boolean(session && session.expires > Date.now() && session.key === secret()?.toString('hex'))
    if (req.method === 'GET' && path === '/api/portfolio') return reply(200,current())
    if (req.method === 'GET' && path === '/api/session') return reply(200,{ authenticated })
    if (!['POST','PUT'].includes(req.method)) return reply(404,{ error: 'Unknown endpoint.' })
    if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
        (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) return reply(403,{ error: 'Request rejected.' })
    const cookie = (value, age) => res.setHeader('Set-Cookie', 'portfolio_session=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age + (process.env.NODE_ENV === 'production' || req.socket.encrypted || req.headers.origin?.startsWith('https://') ? '; Secure' : ''))
    if (req.method === 'POST' && path === '/api/login') {
      const key = secret()
      if (!key) return reply(503,{ error: 'Run npm run admin:setup on the server to create your login.' })
      const { password } = await body(req)
      const now = Date.now()
      for (const [ip, record] of attempts) if (record.until <= now) attempts.delete(ip)
      for (const [id, record] of sessions) if (record.expires <= now) sessions.delete(id)
      const ip = req.socket.remoteAddress
      const record = attempts.get(ip) || { count: 0, until: now + 600000 }
      if (record.count >= 10) return reply(429,{ error: 'Too many attempts. Try again in ten minutes.' })
      if (typeof password !== 'string' || !timingSafeEqual(key,digest(password))) {
        record.count++
        attempts.set(ip,record)
        return reply(401,{ error: 'Incorrect password.' })
      }
      attempts.delete(ip)
      const id = randomBytes(32).toString('hex')
      sessions.set(id,{ expires: now + 8 * 3600000, key: key.toString('hex') })
      cookie(id,28800)
      return reply(200,{ authenticated: true })
    }
    if (!authenticated) return reply(401,{ error: 'Sign in to publish changes.' })
    if (req.method === 'POST' && path === '/api/logout') {
      sessions.delete(token)
      cookie('',0)
      return reply(200,{ authenticated: false })
    }
    if (req.method === 'PUT' && path === '/api/portfolio') {
      const { revision, content } = await body(req)
      try { validate(content) } catch (error) { return reply(400,{ error: error.message }) }
      if (current().revision !== revision) return reply(409,{ error: 'Another session published changes. Reload the editor before trying again.' })
      const result = { revision: revision + 1, content }
      mkdirSync(directory,{ recursive: true, mode: 0o700 })
      writeFileSync(file + '.tmp',JSON.stringify(result),{ mode: 0o600 })
      renameSync(file + '.tmp', file)
      return reply(200,result)
    }
    reply(404,{ error: 'Unknown endpoint.' })
  } catch (error) { reply(error.status || 500,{ error: error.status ? error.message : 'Unable to access portfolio data.' }) }
}
