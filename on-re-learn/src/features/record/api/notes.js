import { getCsrfToken } from '../../auth/api/csrfToken.js'

function validateLocation(materialId, page) {
  if (typeof materialId !== 'string' || !materialId.trim()
    || !Number.isInteger(page) || page < 1 || page > 2147483647) {
    throw new Error('자료와 페이지를 확인해 주세요.')
  }
}

function validNote(note, page) {
  return typeof note?.id === 'string' && note.id.length > 0
    && note.page === page && typeof note.content === 'string'
}

async function readResponse(response) {
  const body = await response.json().catch(() => null)
  // ! 인증/조회 실패를 미작성 노트로 바꾸면 기존 내용을 덮어쓸 수 있다.
  if (response.status === 401) throw new Error('로그인이 필요합니다. 작성 중인 내용을 보관한 후 다시 로그인해 주세요.')
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '메모를 처리하지 못했습니다. 다시 시도해 주세요.')
  return body
}

export async function getNote(materialId, page, signal) {
  validateLocation(materialId, page)
  const query = new URLSearchParams({ materialId, page: String(page) })
  const body = await readResponse(await fetch(`/api/notes?${query}`, {
    credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal,
  }))
  // * 서버가 명시적으로 null을 반환한 경우에만 미작성 페이지다.
  if (body?.note === null) return null
  if (!validNote(body?.note, page)) throw new Error('메모 조회 응답이 올바르지 않습니다.')
  return body.note
}

export async function getNotePages(materialId, signal) {
  if (typeof materialId !== 'string' || !materialId.trim()) throw new Error('자료를 확인해 주세요.')
  const query = new URLSearchParams({ materialId })
  const body = await readResponse(await fetch(`/api/notes/pages?${query}`, {
    credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal,
  }))
  // ! 잘못된 응답을 빈 목록으로 바꾸면 메모가 없는 자료처럼 보인다.
  if (!Array.isArray(body?.pages) || !body.pages.every((page) => Number.isInteger(page) && page > 0)) {
    throw new Error('메모 페이지 응답이 올바르지 않습니다.')
  }
  return body.pages
}

export async function saveNote(materialId, page, content, signal) {
  validateLocation(materialId, page)
  if (typeof content !== 'string') throw new Error('메모 내용이 올바르지 않습니다.')
  const csrf = await getCsrfToken(signal)
  const body = await readResponse(await fetch('/api/notes', {
    method: 'POST', credentials: 'same-origin', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    // * 공백과 빈 문자열도 사용자가 작성한 내용 그대로 저장한다.
    body: JSON.stringify({ materialId, page, content }),
  }))
  if (body?.ok !== true || !validNote(body.note, page) || body.note.content !== content) {
    throw new Error('메모 저장 응답이 올바르지 않습니다.')
  }
  return body.note
}
