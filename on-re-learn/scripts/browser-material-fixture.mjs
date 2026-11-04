import { createServer } from 'node:http'

// * 브라우저 UI 흐름만 확인하는 로컬 합성 API이며 DB·저장소에는 접근하지 않는다.
const materials = []
const deletions = []
if (process.argv.includes('--deletion')) materials.push({ id: 'synthetic-material', week: 1, title: '삭제 시험 PDF' })
if (process.argv.includes('--edit')) materials.push({ id: 'synthetic-material', week: 1, title: '수정 시험 PDF' })
let statusReads = 0
let editRequests = 0
const respond = (response, body, status = 200, headers = {}) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
  response.end(JSON.stringify(body))
}

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:19088')
  if (request.method === 'GET' && url.pathname === '/api/materials/deletions') return respond(response, deletions)
  if (request.method === 'GET' && url.pathname === '/synthetic/edit-requests') return respond(response, { count: editRequests, materials })
  if (request.method === 'PATCH' && url.pathname === '/api/materials/synthetic-material') {
    editRequests += 1
    if (request.headers['x-xsrf-token'] !== 'synthetic-token') return respond(response, { error: 'CSRF 오류' }, 403)
    const parts = []
    for await (const chunk of request) parts.push(chunk)
    let body
    try { body = JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { return respond(response, { error: 'JSON 오류' }, 400) }
    if (body.title === '실패 시험') return respond(response, { error: '합성 수정 실패' }, 503)
    if (typeof body.title !== 'string' || !body.title.trim() || !Number.isInteger(body.week) || body.week < 1) {
      return respond(response, { error: '입력 오류' }, 400)
    }
    materials[0] = { ...materials[0], title: body.title, week: body.week }
    return respond(response, { ok: true, material: materials[0] })
  }
  if (request.method === 'DELETE' && url.pathname === '/api/materials/synthetic-material') {
    if (request.headers['x-xsrf-token'] !== 'synthetic-token') return respond(response, { error: 'CSRF 오류' }, 403)
    if (materials.length) {
      materials.splice(0)
      deletions.push({ materialId: 'synthetic-material', requestedAt: new Date().toISOString() })
      return respond(response, { error: '합성 저장소 삭제 실패: 미완료 목록에서 재시도해 주세요.' }, 503)
    }
    deletions.splice(0)
    return respond(response, { ok: true })
  }
  if (request.method === 'GET' && url.pathname === '/api/subjects/workspace') {
    return respond(response, {
      grades: [{ id: 'synthetic-grade', year: 2026, term: 2, current: true }],
      subjects: [{ id: 'synthetic-subject', name: '합성 브라우저 과목' }],
      selectedGradeId: 'synthetic-grade',
      selectedSubjectId: 'synthetic-subject',
    })
  }
  if (request.method === 'GET' && url.pathname === '/api/materials') return respond(response, materials)
  if (request.method === 'GET' && url.pathname === '/api/auth/csrf') {
    return respond(response, { headerName: 'X-XSRF-TOKEN' }, 200, { 'Set-Cookie': 'XSRF-TOKEN=synthetic-token; Path=/; SameSite=Lax' })
  }
  if (request.method === 'POST' && url.pathname === '/api/materials') {
    const parts = []
    for await (const chunk of request) parts.push(chunk)
    const body = Buffer.concat(parts).toString('latin1')
    if (request.headers['x-xsrf-token'] !== 'synthetic-token' || !body.includes('%PDF-')) {
      return respond(response, { error: '합성 요청이 유효하지 않습니다.' }, 400)
    }
    materials.push({ id: 'synthetic-material', week: 1, title: '합성 PDF' })
    return respond(response, { id: 'synthetic-material', storagePath: 'synthetic/path.pdf' }, 201)
  }
  if (request.method === 'GET' && url.pathname === '/api/materials/status') {
    statusReads += 1
    return respond(response, { materialId: 'synthetic-material', status: statusReads > 1 ? 'DONE' : 'PENDING', attempts: statusReads > 1 ? 1 : 0, maxAttempts: 3 })
  }
  if (request.method === 'GET' && url.pathname === '/api/materials/file_url') {
    return respond(response, { signedUrl: 'https://example.invalid/synthetic.pdf' })
  }
  respond(response, { error: '합성 API 경로가 없습니다.' }, 404)
}).listen(19088, '127.0.0.1')
