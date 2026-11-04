import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link } from 'react-router'
import App from '../src/App.jsx'
import '../src/index.css'

let mode = 'filled'
let createMode = 'success'
let releases = []
let posts = 0
document.cookie = 'XSRF-TOKEN=synthetic; path=/'
const emptyAccuracy = () => ({ total: 0, correct: 0, wrong: 0, accuracy: 0 })
const emptyPurpose = () => ({ attempts: 0, ...emptyAccuracy() })
const data = (id, empty) => ({
  material: { id, title: id === 'B' ? 'Second' : 'First', week: 3, subjectName: 'Statistics', grade: { year: 2, term: 1 } },
  summary: { totalAttempts: empty ? 0 : 2, totalQuestions: empty ? 0 : 4,
    totalCorrect: 0, totalWrong: empty ? 0 : 4, accuracy: 0, averageScore: 0, bestScore: 0, latestScore: 0 },
  understanding: { level: empty ? 'NONE' : 'LOW', label: empty ? '통계 없음' : '낮음',
    message: empty ? '아직 제출된 퀴즈 결과가 없습니다.' : '복습이 필요합니다.' },
  typeStats: { mcq: emptyAccuracy(), tf: emptyAccuracy(), short: emptyAccuracy() },
  purposeStats: { GENERAL: emptyPurpose(), WRONG_REVIEW: emptyPurpose(), WEAK_TOPIC: emptyPurpose() },
  trend: empty ? [] : [{ attemptId: 'one', submittedAt: null, score: 0, maxScore: 100, accuracy: 0, purpose: 'GENERAL' }],
  weakTopics: empty ? [] : [
    { topic: 'lower rate', total: 2, correct: 1, wrong: 1, accuracy: 50 },
    { topic: 'higher rate', total: 2, correct: 0, wrong: 2, accuracy: 0 },
  ],
  recommendations: ['Review these topics'],
})

window.fetch = async (url, options = {}) => {
  const request = new URL(url, location.href)
  if (request.pathname === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
  if (request.pathname === '/api/quiz/quiz-sets' && options.method === 'POST') {
    posts += 1
    document.getElementById('post-count').textContent = String(posts)
    const body = JSON.parse(options.body)
    if (body.materialId !== 'A' || body.purpose !== 'WEAK_TOPIC'
      || JSON.stringify(body.sourceTopics) !== JSON.stringify(['higher rate', 'lower rate'])
      || options.headers['X-XSRF-TOKEN'] !== 'synthetic') throw new Error('Weak review contract mismatch')
    const selected = createMode
    if (selected === 'delay') await new Promise(resolve => { releases.push(resolve) })
    if (selected === 'failure') return Response.json({ error: 'Synthetic creation failure' }, { status: 503 })
    return Response.json({ ok: true, quizSetId: 'weak', createdAt: '2026-10-13T00:00:00Z', summaryId: 'summary', sourceHash: 'hash' })
  }
  if (request.pathname === '/api/attempt/start') return Response.json({ error: 'Synthetic take reached' }, { status: 503 })
  if (request.pathname !== '/api/stats/material') throw new Error('Unexpected fixture request')
  if (options.cache !== 'no-store' || options.credentials !== 'same-origin') throw new Error('Stats request contract mismatch')
  const id = request.searchParams.get('materialId')
  const selected = mode
  if (selected === 'delay') await new Promise(resolve => { releases.push(resolve) })
  if (selected === 'failure') return Response.json({ error: 'Synthetic stats failure' }, { status: 500 })
  if (selected === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(data(id, selected === 'empty'))
}

// eslint-disable-next-line react-refresh/only-export-components -- standalone browser fixture
function Fixture() {
  return <><aside>
    <label>Stats mode <select defaultValue="filled" onChange={e => { mode = e.target.value }}>
      {['filled', 'empty', 'failure', 'unauthorized', 'delay'].map(value => <option key={value}>{value}</option>)}
    </select></label>
    <label>Create mode <select defaultValue="success" onChange={e => { createMode = e.target.value }}>
      {['success', 'failure', 'delay'].map(value => <option key={value}>{value}</option>)}
    </select></label>
    <p>POST count: <output id="post-count">0</output></p>
    <button type="button" onClick={() => { const pending = releases; releases = []; pending.forEach(resolve => resolve()) }}>Release requests</button>
    <Link to="/stats?materialId=A&subjectId=S">Stats A</Link>{' '}
    <Link to="/stats?materialId=B&subjectId=S">Stats B</Link>
  </aside><App /></>
}
createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><Fixture /></BrowserRouter></React.StrictMode>)
