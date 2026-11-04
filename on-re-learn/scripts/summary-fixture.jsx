import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import MaterialSummary from '../src/features/summary/MaterialSummary.jsx'
const saved = new Map()
let fail = false
const content = '# Summary heading\n## Main section\n### Detail\n- **Keyword**: Explanation (p. 2)\n1. Review [2]\n<script>alert(1)</script>'
window.fetch = async (url, options = {}) => {
  if (options.signal?.aborted) throw new DOMException('cancelled', 'AbortError')
  if (url === '/api/auth/csrf') {
    document.cookie = 'XSRF-TOKEN=synthetic; path=/'
    return Response.json({ headerName: 'X-XSRF-TOKEN' })
  }
  if (!String(url).startsWith('/api/summary/summaries')) throw new Error('Unexpected fixture request')
  if (fail) return Response.json({ error: 'Synthetic failure' }, { status: 503 })
  if (options.method === 'POST') {
    const { materialId } = JSON.parse(options.body)
    const reused = saved.has(materialId)
    const value = { summaryId: materialId, sourceHash: 'hash', content: content + '\nMaterial ' + materialId, adaptive: content, reused }
    saved.set(materialId, value)
    return Response.json({ ok: true, ...value })
  }
  const id = new URL(url, window.location.href).searchParams.get('materialId')
  return Response.json({ summary: saved.get(id) ?? null })
}
// eslint-disable-next-line react-refresh/only-export-components -- standalone synthetic test entry
function Fixture() {
  const [id, setId] = useState('A')
  return <main><h1>Summary fixture {id}</h1>
    <button onClick={() => setId(id === 'A' ? 'B' : 'A')}>Switch material</button>
    <button onClick={() => { fail = !fail }}>Toggle failure</button>
    <MaterialSummary key={id} materialId={id} />
  </main>
}
createRoot(document.getElementById('root')).render(<React.StrictMode><Fixture /></React.StrictMode>)
