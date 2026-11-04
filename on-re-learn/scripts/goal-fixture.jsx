import React from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import App from '../src/App.jsx'
import '../src/index.css'

let readMode = new URLSearchParams(location.search).get('read') || 'success'
let saveMode = 'success'
let progressMode = 'success'
let progressReads = 0
let myPageMode = 'success'
let myPageReads = 0
let materialMode = 'success'
let recentMode = 'success'
let goal = { dailyQuizGoal: 10, weeklyQuizGoal: 70, dailyMaterialGoal: 3, weeklyMaterialGoal: 15 }
let putCount = 0
let release
document.cookie = 'XSRF-TOKEN=synthetic; path=/'

window.fetch = async (url, options = {}) => {
  const path = new URL(url, location.href).pathname
  if (path === '/api/auth/me') return Response.json({ id: 'synthetic', email: 'test@example.invalid' })
  if (path === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
  if (path === '/api/mypage') {
    myPageReads += 1
    document.getElementById('mypage-reads').textContent = String(myPageReads)
    if (options.credentials !== 'same-origin' || options.cache !== 'no-store') {
      throw new Error('MyPage request contract mismatch')
    }
    if (myPageMode === 'failure') return Response.json({ error: 'Synthetic MyPage failure' }, { status: 500 })
    if (myPageMode === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
    const record = { type: '퀴즈', title: '수학 - 합성 퀴즈', right: '0/100',
      date: '10.19', createdAt: '2026-10-19T02:00:00Z' }
    return Response.json({ email: 'test@example.invalid', goal,
      quizProgress: { todayCount: 2, weeklyCount: 5, todayPercent: 20, weeklyPercent: 7 },
      quiz: { totalQuizCount: 1, accuracy: 0, subjectStats: [{ name: '수학', rate: 0 }],
        chartData: Array.from({ length: 7 }, (_, index) => ({ label: `10.${String(13 + index)}`, rate: index === 6 ? 0 : 50 })),
        recentItems: [record], studyRecords: [record] } })
  }
  if (path === '/api/goals/quiz-progress') {
    progressReads += 1
    document.getElementById('progress-reads').textContent = String(progressReads)
    if (options.credentials !== 'same-origin' || options.cache !== 'no-store') {
      throw new Error('Progress request contract mismatch')
    }
    if (progressMode === 'failure') return Response.json({ error: 'Synthetic progress failure' }, { status: 500 })
    if (progressMode === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
    const percent = (count, target) => target === 0 ? 0 : Math.min(Math.round(count * 100 / target), 100)
    return Response.json({
      todayCount: 2, weeklyCount: 5,
      todayPercent: percent(2, goal.dailyQuizGoal),
      weeklyPercent: percent(5, goal.weeklyQuizGoal),
    })
  }
  if (path === '/api/goals/material-progress') {
    if (materialMode === 'failure') return Response.json({ error: 'Synthetic material progress failure' }, { status: 500 })
    if (materialMode === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
    const percent = (count, target) => target === 0 ? 0 : Math.min(Math.round(count * 100 / target), 100)
    return Response.json({ todayCount: 2, weeklyCount: 4,
      todayPercent: percent(2, goal.dailyMaterialGoal), weeklyPercent: percent(4, goal.weeklyMaterialGoal) })
  }
  if (path === '/api/activity/material-study/recent') {
    if (recentMode === 'failure') return Response.json({ error: 'Synthetic recent study failure' }, { status: 500 })
    if (recentMode === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
    return Response.json([
      { materialId: 'live', subjectId: 'subject', title: '자료 A', studyDate: '2026-10-22', lastAt: '2026-10-22T00:00:00Z' },
      { materialId: 'deleted', subjectId: null, title: '삭제된 자료', studyDate: '2026-10-21', lastAt: '2026-10-21T00:00:00Z' },
    ])
  }
  if (path !== '/api/goals') throw new Error('Unexpected fixture request')
  if (options.credentials !== 'same-origin' || options.cache !== 'no-store') {
    throw new Error('Goal request contract mismatch')
  }
  if (options.method === 'PUT') {
    putCount += 1
    document.getElementById('put-count').textContent = String(putCount)
    if (options.headers['X-XSRF-TOKEN'] !== 'synthetic') throw new Error('CSRF mismatch')
    const input = JSON.parse(options.body)
    if (Object.keys(input).sort().join(',') !== 'dailyMaterialGoal,dailyQuizGoal,weeklyMaterialGoal,weeklyQuizGoal') {
      throw new Error('Goal payload mismatch')
    }
    const mode = saveMode
    if (mode === 'delay') await new Promise(resolve => { release = resolve })
    if (mode === 'failure') return Response.json({ error: 'Synthetic save failure' }, { status: 500 })
    goal = input
    return Response.json({ goal })
  }
  if (readMode === 'failure') return Response.json({ error: 'Synthetic read failure' }, { status: 500 })
  if (readMode === 'unauthorized') return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json({ goal })
}

// eslint-disable-next-line react-refresh/only-export-components -- standalone browser fixture
function Fixture() {
  return <><aside>
    <label>Read mode <select defaultValue={readMode} onChange={event => { readMode = event.target.value }}>
      <option>success</option><option>failure</option><option>unauthorized</option>
    </select></label>
    <label>Save mode <select onChange={event => { saveMode = event.target.value }}>
      <option>success</option><option>failure</option><option>delay</option>
    </select></label>
    <label>Progress mode <select onChange={event => { progressMode = event.target.value }}>
      <option>success</option><option>failure</option><option>unauthorized</option>
    </select></label>
    <label>MyPage mode <select onChange={event => { myPageMode = event.target.value }}>
      <option>success</option><option>failure</option><option>unauthorized</option>
    </select></label>
    <label>Material mode <select onChange={event => { materialMode = event.target.value }}>
      <option>success</option><option>failure</option><option>unauthorized</option>
    </select></label>
    <label>Recent mode <select onChange={event => { recentMode = event.target.value }}>
      <option>success</option><option>failure</option><option>unauthorized</option>
    </select></label>
    <p>Progress reads: <output id="progress-reads">0</output></p>
    <p>MyPage reads: <output id="mypage-reads">0</output></p>
    <p>PUT count: <output id="put-count">0</output></p>
    <button type="button" onClick={() => { release?.(); release = null }}>Release save</button>
  </aside><App /></>
}
createRoot(document.getElementById('root')).render(<React.StrictMode><MemoryRouter initialEntries={['/account']}><Fixture /></MemoryRouter></React.StrictMode>)
