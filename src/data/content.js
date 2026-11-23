import * as seed from './portfolioData.js'

export const { navLinks, ...defaults } = seed
const workEntry = { id: 1, title: '', organization: '', duration: '', location: '', description: '', highlights: [''], icon: '💼' }
export function itemTemplate(key, example) {
  if (key === 'experience') return workEntry
  if (key === 'projects') return { ...defaults.projects[0], stars: 0 }
  return example[0] ?? ''
}

export function blankItem(template) {
  if (Array.isArray(template)) return []
  if (typeof template === 'object' && template !== null) {
    return Object.fromEntries(Object.entries(template).map(([k,v]) => [k,
      k === 'id' ? crypto.randomUUID() : ['gradient','color','type','icon'].includes(k) ? v : blankItem(v)]))
  }
  if (typeof template === 'number') return 0
  if (typeof template === 'boolean') return false
  return ''
}

export function validate(value, model = defaults, key = 'portfolio') {
  const invalid = () => { throw Error('Check the ' + key + ' field.') }
  if (Array.isArray(model)) {
    if (!Array.isArray(value) || value.length > 500) invalid()
    value.forEach(item => validate(item, itemTemplate(key, model), key + ' entry'))
  } else if (model !== null && typeof model === 'object') {
    if (!value || Array.isArray(value) || typeof value !== 'object') invalid()
    for (const field of Object.keys(value)) if (!Object.hasOwn(model, field)) invalid()
    for (const [field, sample] of Object.entries(model)) {
      if (field === 'stars' && value[field] === undefined) continue
      validate(value[field], sample, field)
    }
  } else if (key === 'id') {
    if (!Number.isSafeInteger(value) && !(typeof value === 'string' && /^[\w-]{1,80}$/.test(value))) invalid()
  } else if (typeof model === 'number') {
    if (!Number.isFinite(value) || value < 0 || (key === 'level' && value > 100)) invalid()
  } else if (typeof model === 'boolean') {
    if (typeof value !== 'boolean') invalid()
  } else {
    if (key === 'live' && value === null) return
    if (typeof value !== 'string' || value.length > 20000) invalid()
    if (['name','title','label'].includes(key) && !value.trim()) invalid()
    if (['facebook','linkedin','github','link','live','resume'].includes(key) && value) {
      if (key === 'resume' && /^\/[\w./%-]+$/.test(value) && !value.startsWith('//')) return
      try { if (!['https:', 'http:'].includes(new URL(value).protocol)) invalid() } catch { invalid() }
    }
  }
}
