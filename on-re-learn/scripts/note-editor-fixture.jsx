import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Link, useSearchParams } from 'react-router'
import NoteEditor from '../src/features/record/NoteEditor.jsx'

// * 이 시험 페이지에서만 사용하는 메모리 API다. DB·실제 인증·저장소에 접근하지 않는다.
const notes = new Map()
let failSave = false
let failRead = false
globalThis.fetch = async (url, options = {}) => {
  if (url === '/api/auth/csrf') {
    document.cookie = 'XSRF-TOKEN=synthetic; SameSite=Lax; Path=/scripts'
    return Response.json({ headerName: 'X-XSRF-TOKEN' })
  }
  if (!url.startsWith('/api/notes')) throw new Error('Unexpected fixture request')
  if (options.method === 'POST') {
    if (failSave) return Response.json({ error: '합성 저장 실패' }, { status: 500 })
    const body = JSON.parse(options.body)
    const note = { id: `note-${body.page}`, page: body.page, content: body.content }
    notes.set(body.page, note)
    return Response.json({ ok: true, note })
  }
  if (failRead) return Response.json({ error: '합성 조회 실패' }, { status: 500 })
  const page = Number(new URL(url, location.origin).searchParams.get('page'))
  return Response.json({ note: notes.get(page) ?? null })
}

export default function Fixture() {
  const [params] = useSearchParams()
  const page = Number(params.get('page') || 1)
  return <main>
    <Link to="?page=1">1페이지</Link> <Link to="?page=2">2페이지</Link>
    <label><input type="checkbox" onChange={(event) => { failSave = event.target.checked }} />저장 실패</label>
    <label><input type="checkbox" onChange={(event) => { failRead = event.target.checked }} />조회 실패</label>
    <NoteEditor key={page} materialId="synthetic" page={page} />
  </main>
}

const router = createBrowserRouter([{ path: '*', element: <Fixture /> }])
createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)
