import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const admin = /^\/admin\/?$/.test(location.pathname)
const Page = React.lazy(() => admin ? import('./admin/Admin') : import('./App'))
createRoot(document.getElementById('root')).render(
  <React.StrictMode><React.Suspense fallback={<p className="p-6">Loading…</p>}><Page /></React.Suspense></React.StrictMode>
)
