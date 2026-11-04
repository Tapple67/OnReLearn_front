import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function createSubject(gradeId, name, signal) {
  // * 학기 소유권은 서버가 검증하며, 브라우저는 상태 변경에 필요한 CSRF 헤더를 보낸다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/subjects', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ gradeId, name }),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '과목 추가에 실패했습니다.')
  if (body?.ok !== true || typeof body.subject?.id !== 'string') throw new Error('과목 추가 결과를 확인하지 못했습니다.')
  return body.subject
}
