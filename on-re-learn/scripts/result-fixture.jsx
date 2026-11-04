import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link } from 'react-router'
import App from '../src/App.jsx'
import MaterialQuizzes from '../src/features/quiz/MaterialQuizzes.jsx'
import '../src/index.css'
const time = '2026-10-10T00:00:00Z'
let mode = 'normal'
let reviewMode = 'normal'
let reviewCalls = 0
document.cookie = 'XSRF-TOKEN=synthetic; path=/'
let releases = []
const items = [
 { id: 'm', order: 0, type: 'mcq', question: 'First choice', choices: ['First', 'Second'], answerKey: { correctIndex: 0 } },
 { id: 't', order: 1, type: 'tf', question: 'False answer', choices: null, answerKey: { correct: false } },
 { id: 's', order: 2, type: 'short', question: 'Short answer', choices: null, answerKey: { accepted: ['Alpha', 'Beta'] } },
].map(item => ({ ...item, points: 1, topic: 'Synthetic topic', explanation: '<b>literal explanation</b>' }))
window.fetch = async (url, options = {}) => {
 const request = new URL(url, location.href)
 if (request.pathname === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
 if (request.pathname === '/api/quiz/quiz-sets' && options.method === 'POST') {
  reviewCalls += 1
  document.getElementById('review-requests').textContent = String(reviewCalls)
  const body = JSON.parse(options.body)
  if (body.materialId !== 'A' || body.purpose !== 'WRONG_REVIEW' || body.sourceAttemptId !== 'zero'
    || options.headers['X-XSRF-TOKEN'] !== 'synthetic') throw new Error('Review contract mismatch')
  const selected = reviewMode
  if (selected === 'delay') await new Promise(resolve => { releases.push(resolve) })
  if (selected === 'fail') return Response.json({ error: 'Synthetic review failure' }, { status: 503 })
  return Response.json({ ok: true, quizSetId: 'review', createdAt: time, summaryId: 'summary', sourceHash: 'hash' })
 }
 if (request.pathname === '/api/attempt/start') return Response.json({ error: 'Synthetic review take reached' }, { status: 503 })
 if (request.pathname === '/api/quiz/quiz-sets') return Response.json({ quizSets: [
  { id: 'set', title: 'Zero score', createdAt: time, itemCount: 3, latestAttempt: {
   id: 'zero', status: 'GRADED', score: 0, maxScore: 100, startedAt: time, submittedAt: time,
  } },
 ] })
 if (request.pathname !== '/api/attempt/result') throw new Error('Unexpected fixture request')
 if (options.cache !== 'no-store') throw new Error('Cache contract missing')
 const id = request.searchParams.get('attemptId')
 const selectedMode = mode
 // * Resolve after cancellation to check that a previous ID cannot replace the current result.
 if (selectedMode === 'delay') await new Promise(resolve => { releases.push(resolve) })
 if (['401', '404', '500'].includes(selectedMode)) return Response.json({ error: 'Synthetic ' + selectedMode }, { status: Number(selectedMode) })
 const nullable = id === 'nullable'
 return Response.json({ attempt: {
  id, status: nullable ? 'SUBMITTED' : 'GRADED', score: nullable ? null : 0, maxScore: nullable ? null : 100,
  startedAt: time, submittedAt: time, gradedAt: nullable ? null : time,
  quizSet: { id: 'set', materialId: 'A', title: 'Result ' + id, items },
  answers: items.map((item, i) => ({
   quizItemId: item.id, response: nullable ? null : [{ selectedIndex: 0 }, { value: false }, { text: '  raw answer  ' }][i],
   isCorrect: nullable ? null : false, earned: nullable ? null : 0, feedback: nullable ? null : 'Synthetic feedback',
  })),
 } })
}
// eslint-disable-next-line react-refresh/only-export-components -- standalone browser fixture
function Fixture() {
 return <><aside>
 <label>Review mode <select defaultValue="normal" onChange={e => { reviewMode = e.target.value }}>
 {['normal', 'fail', 'delay'].map(value => <option key={value}>{value}</option>)}
 </select></label>
 <p>Review requests: <output id="review-requests">0</output></p>
 <label>Mode <select defaultValue="normal" onChange={e => { mode = e.target.value }}>
 {['normal','401','404','500','delay'].map(value => <option key={value}>{value}</option>)}
 </select></label>
 <button onClick={() => { const pending = releases; releases = []; pending.forEach(resolve => resolve()) }}>Release requests</button>
 <Link to="/quiz/result?attemptId=zero">Zero result</Link>{' '}
 <Link to="/quiz/result?attemptId=nullable">Nullable result</Link>{' '}
 <Link to="/quiz/result">Missing ID</Link>
 <MaterialQuizzes materialId="A" />
 </aside><App /></>
}
createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><Fixture /></BrowserRouter></React.StrictMode>)
