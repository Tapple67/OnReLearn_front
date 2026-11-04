import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import SubjectWorkspacePage from '../src/features/subject/SubjectWorkspacePage.jsx'

// * 실제 홈 컴포넌트를 실행하며 합성 응답만 사용한다. DB와 저장소에는 접근하지 않는다.
let deleted = false
let deletes = 0
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin)
  if (url.pathname === '/api/subjects/workspace') return Response.json({ grades: [{id:'grade', year:2026, term:2, current:true}], subjects: deleted ? [] : [{id:'subject',name:'합성 삭제 과목'}], selectedGradeId:'grade',selectedSubjectId:deleted ? null : 'subject' })
  if (url.pathname === '/api/home') return Response.json({
    grades: [{ id: 'grade', year: 2026, term: 2 }],
    currentGrade: { id: 'grade', year: 2026, term: 2,
      subjects: deleted ? [] : [{ id: 'subject', name: '합성 삭제 과목' }] },
  })
  if (url.pathname === '/api/auth/csrf') {
    document.cookie = 'XSRF-TOKEN=synthetic; Path=/; SameSite=Lax'
    return Response.json({ headerName: 'X-XSRF-TOKEN' })
  }
  if (url.pathname === '/api/subjects' && options.method === 'DELETE') {
    if (options.headers['X-XSRF-TOKEN'] !== 'synthetic')
      return Response.json({ error: '합성 CSRF 오류' }, { status: 403 })
    deletes += 1
    deleted = true
    document.getElementById('delete-count').textContent = String(deletes)
    return Response.json({ ok: true })
  }
  if (['/api/materials', '/api/quiz/recent', '/api/activity/material-study/recent', '/api/materials/deletions'].includes(url.pathname))
    return Response.json([])
  throw new Error(`합성 미지원 경로: ${url.pathname}`)
}

createRoot(document.getElementById('root')).render(<BrowserRouter><SubjectWorkspacePage />
  <p>합성 DELETE 요청 수: <output id="delete-count">0</output></p></BrowserRouter>)
