import { randomBytes, createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { directory } from './api.js'

if (process.env.ADMIN_PASSWORD) throw Error('ADMIN_PASSWORD already configures this login.')
const password = randomBytes(24).toString('base64url')
mkdirSync(directory,{ recursive: true, mode: 0o700 })
try {
  writeFileSync(join(directory,'admin.sha256'), createHash('sha256').update(password).digest('hex'),{ flag: 'wx', mode: 0o600 })
  console.log('Save your /admin password in a password manager.\n' + password)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('An admin login already exists. See README for password recovery.')
}
