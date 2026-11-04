import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import MaterialQuizzes from '../src/features/quiz/MaterialQuizzes.jsx'
const time = '2026-10-10T00:00:00Z'
const saved = new Map([['A', [{ id: 'zero', title: 'Zero score', createdAt: time, itemCount: 10,
 latestAttempt: { id: 'attempt', status: 'GRADED', score: 0, maxScore: 100, startedAt: time, submittedAt: time } }]], ['B', []]])
let mode = 'normal'
let posts = 0
let patches = 0
let failRead = false
let release
window.fetch = async (url, options = {}) => {
 if (url === '/api/auth/csrf') {
  document.cookie = 'XSRF-TOKEN=synthetic; path=/'
  return Response.json({ headerName: 'X-XSRF-TOKEN' })
 }
 if (!String(url).startsWith('/api/quiz/quiz-sets')) throw new Error('Unexpected fixture request')
 if (options.method === 'PATCH') {
  const input = JSON.parse(options.body)
  patches++
  document.getElementById('patches').textContent = String(patches)
  if (options.headers['X-XSRF-TOKEN'] !== 'synthetic') throw new Error('CSRF missing')
  if (mode === 'delay') await new Promise((resolve) => { release = resolve })
  if (mode === 'post-fail') return Response.json({ error: 'Synthetic rename failure' }, { status: 503 })
  const value = [...saved.values()].flat().find((set) => set.id === input.quizSetId)
  value.title = input.title
  if (mode === 'refresh-fail') failRead = true
  return Response.json({ ok: true, quizSet: { id: value.id, title: value.title, createdAt: value.createdAt } })
 }
 const post = options.method === 'POST'
 const id = post ? JSON.parse(options.body).materialId : new URL(url, location.href).searchParams.get('materialId')
 if (post) {
  document.getElementById('spec').textContent = JSON.stringify(JSON.parse(options.body).spec)
  posts++
  document.getElementById('posts').textContent = String(posts)
  if (options.headers['X-XSRF-TOKEN'] !== 'synthetic') throw new Error('CSRF missing')
 }
 if (mode === 'delay') await new Promise((resolve) => { release = resolve })
 // * Deliberately resolve even after abort to exercise the component's late response guard.
 if ((post && mode === 'post-fail') || (!post && (mode === 'read-fail' || failRead))) {
  failRead = false
  return Response.json({ error: 'Synthetic failure' }, { status: 503 })
 }
 if (post) {
  const value = { id: id + posts, title: 'Generated ' + id + posts, createdAt: time, itemCount: 10, latestAttempt: null }
  saved.get(id).unshift(value)
  if (mode === 'refresh-fail') failRead = true
  return Response.json({ ok: true, quizSetId: value.id, createdAt: time, summaryId: 's', sourceHash: 'hash' })
 }
 return Response.json({ quizSets: saved.get(id) })
}
// eslint-disable-next-line react-refresh/only-export-components -- standalone fixture
function Fixture() {
 const [id, setId] = useState('A')
 return <main><h1>Quiz fixture {id}</h1>
 <p>Requested spec: <span id="spec"></span></p>
 <p>PATCH count: <span id="patches">0</span></p>
 <p>POST count: <span id="posts">0</span></p>
 <button onClick={() => setId(id === 'A' ? 'B' : 'A')}>Switch material</button>
 <label>Mode <select defaultValue="normal" onChange={(e) => { mode = e.target.value }}>
 {['normal','read-fail','post-fail','refresh-fail','delay'].map((m) => <option key={m}>{m}</option>)}
 </select></label>
 <button onClick={() => { mode = 'normal'; release?.() }}>Release request</button>
 <MaterialQuizzes materialId={id} />
 </main>
}
createRoot(document.getElementById('root')).render(<React.StrictMode><Fixture /></React.StrictMode>)
