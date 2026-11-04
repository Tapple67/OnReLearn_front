import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import RecordPage from '../src/features/record/RecordPage.jsx'
import pdf from './syntheticPdf.js'

const notes = new Map()
let studyWrites = 0
const originalFetch = globalThis.fetch.bind(globalThis)
// * 실제 RecordPage/API/PDF 렌더러를 사용하되 합성 URL만 메모리 응답한다.
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin)
  if (url.origin === 'https://record-fixture.invalid') {
    return new Response(pdf, { headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(pdf.length) } })
  }
  if (url.pathname === '/api/auth/csrf') {
    document.cookie = 'XSRF-TOKEN=synthetic; SameSite=Lax; Path=/scripts'
    return Response.json({ headerName: 'X-XSRF-TOKEN' })
  }
  if (url.pathname === '/api/materials') return Response.json([
    { id: 'material-a', week: 1, title: '합성 자료 A' },
    { id: 'material-b', week: 2, title: '합성 자료 B' },
  ])
  if (url.pathname === '/api/materials/file_url') return Response.json({ signedUrl: `https://record-fixture.invalid/${url.searchParams.get('materialId')}.pdf` })
  if (url.pathname === '/api/notes/pages') return Response.json({ pages: [...notes.values()].filter((note) => note.content.trim()).map((note) => note.page) })
  if (url.pathname === '/api/notes') {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body)
      const id = `${body.materialId}:${body.page}`
      const note = { id, page: body.page, content: body.content }
      notes.set(id, note)
      return Response.json({ ok: true, note })
    }
    return Response.json({ note: notes.get(`${url.searchParams.get('materialId')}:${url.searchParams.get('page')}`) ?? null })
  }
  if (url.pathname === '/api/activity/material-study' && options.method === 'POST') {
    studyWrites += 1
    document.getElementById('study-writes').textContent = String(studyWrites)
    return Response.json({ ok: true })
  }
  if (url.pathname.startsWith('/api/')) throw new Error('Unexpected fixture API')
  return originalFetch(input, options)
}

const router = createBrowserRouter([{ path: '*', element: <RecordPage /> }])
createRoot(document.getElementById('root')).render(<><p>자료 활동 요청: <output id="study-writes">0</output></p>
  <RouterProvider router={router} /></>)
