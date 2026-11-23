import { useEffect, useState } from 'react'
import { defaults, itemTemplate, blankItem, validate } from '../data/content'
import './admin.css'

const names = { personalInfo: 'Profile', skills: 'Skills', projects: 'Projects', experience: 'Work experience',
  education: 'Education', achievements: 'Achievements', publications: 'Publications', extracurricular: 'Community roles',
  stats: 'Statistics', traits: 'Personal traits', funFacts: 'Fun facts', aiml: 'AI / ML', hireable: 'Available for opportunities',
  taglines: 'Rotating titles', resume: 'Résumé link', live: 'Live demo URL', link: 'Publication URL' }
const label = key => names[key] || key.replace(/([A-Z])/g,' $1').replace(/^./, char => char.toUpperCase())
const hidden = ['id','gradient','color','type','featured']

async function request(path, method = 'GET', data) {
  const response = await fetch('/api/' + path, { method, headers: { 'Content-Type':'application/json' }, body: JSON.stringify(data) })
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('The portfolio server is unavailable.')
  const result = await response.json()
  if (!response.ok) throw Object.assign(Error(result.error),{ status: response.status })
  return result
}

function Entry({ title, children }) {
  const [open, setOpen] = useState(!title)
  return <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{title || 'New entry'}</summary>{children}
  </details>
}

function Fields({ field, model, value, change }) {
  if (Array.isArray(model)) {
    const sample = itemTemplate(field, model)
    const replace = (index, item) => change(value.map((old,i) => i === index ? item : old))
    return <fieldset><legend>{label(field)} <small>({value.length})</small></legend>
      {value.map((item, i) => {
        const remove = <button className="remove" type="button" onClick={() => change(value.filter((_,n) => n !== i))}>Remove<span className="sr-only"> {item?.title || item?.name || field + ' entry ' + (i+1)}</span></button>
        if (typeof sample === 'string') return <div className="inline-entry" key={i}>
          <input aria-label={label(field) + ' ' + (i+1)} value={item} onChange={e => replace(i,e.target.value)} />{remove}</div>
        return <Entry key={item.id ?? i} title={item.title || item.name || item.label}>
          <Fields field={field} model={sample} value={item} change={v => replace(i,v)} />{remove}
        </Entry>
      })}
      <button type="button" className="add" onClick={() => change([...value, blankItem(sample)])}>+ Add entry</button>
    </fieldset>
  }
  if (model !== null && typeof model === 'object') return <div className="field-grid">
    {Object.entries(model).filter(([key]) => !hidden.includes(key)).map(([key,sample]) =>
      <Fields key={key} field={key} model={sample} value={value[key] ?? (typeof sample === 'number' ? 0 : '')}
        change={v => change({ ...value, [key]:v })} />)}
  </div>
  if (typeof model === 'boolean') return <label className="check"><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} />{label(field)}</label>
  const long = ['bio','description','shortBio'].includes(field)
  return <label className={long ? 'wide' : ''}>{label(field)}
    {long ? <textarea rows={field === 'shortBio' ? 2 : 4} value={value} onChange={e => change(e.target.value)} /> :
    <input type={typeof model === 'number' ? 'number' : 'text'} value={value} onChange={e => change(typeof model === 'number' ? Number(e.target.value) : e.target.value)} />}
  </label>
}

export default function Admin() {
  const [signed,setSigned] = useState(null), [password,setPassword] = useState('')
  const [saved,setSaved] = useState(null), [draft,setDraft] = useState(null)
  const [section,setSection] = useState('personalInfo'), [busy,setBusy] = useState(false), [message,setMessage] = useState('')
  const dirty = draft !== saved?.content && draft !== null
  async function load() {
    const data = await request('portfolio')
    setSaved(data); setDraft(data.content)
  }
  useEffect(() => {
    document.title = 'Portfolio editor'
    request('session').then(async ({ authenticated }) => {
      if (authenticated) await load()
      setSigned(authenticated)
    }).catch(error => { setMessage(error.message); setSigned(false) })
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload',warn)
    return () => window.removeEventListener('beforeunload',warn)
  }, [dirty])
  async function act(action) {
    setBusy(true); setMessage('')
    try { await action() } catch (error) {
      setMessage(error.message)
      if (error.status === 401) setSigned(false)
    } finally { setBusy(false) }
  }
  const login = e => {
    e.preventDefault()
    act(async () => { await request('login','POST',{ password }); setPassword(''); if (!draft) await load(); setSigned(true) })
  }
  const publish = () => act(async () => {
    validate(draft)
    const result = await request('portfolio','PUT',{ revision:saved.revision, content:draft })
    setSaved(result); setDraft(result.content); setMessage('Changes published.')
  })
  const logout = () => {
    if (dirty && !confirm('Discard unpublished changes and sign out?')) return
    act(async () => { await request('logout','POST',{}); setSigned(false); setDraft(null); setSaved(null) })
  }
  return <main className="studio">
    <header><a href="/">View portfolio</a>{signed && <button disabled={busy} onClick={logout}>Sign out</button>}</header>
    {signed === null ? <p role="status">Checking session…</p> : !signed ?
    <form className="login-card" onSubmit={login}>
      <h1>Portfolio editor</h1><p>Sign in to manage your portfolio.</p>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p role="status">{message}</p>
    </form> :
    <div className="studio-body"><aside><h1>Portfolio editor</h1><nav aria-label="Content sections">
      {Object.keys(names).filter(key => Object.hasOwn(defaults,key)).map(key => <button key={key} aria-current={key === section ? 'page' : undefined} onClick={() => setSection(key)}>{label(key)}</button>)}
    </nav></aside>
    <section className="studio-content"><div className="publish"><div><h2>{label(section)}</h2><p role="status">{message || (dirty ? 'Unpublished changes' : 'Published version')}</p></div>
      <button className="primary" disabled={!dirty || busy} onClick={publish}>{busy ? 'Saving…' : 'Publish changes'}</button></div>
      <fieldset disabled={busy} className="editor-fields"><Fields key={section} field={section} value={draft[section]} model={defaults[section]}
        change={value => { setDraft({ ...draft,[section]:value }); setMessage('') }} /></fieldset>
    </section></div>}
  </main>
}
