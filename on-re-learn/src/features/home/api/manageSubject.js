import { getCsrfToken } from '../../auth/api/csrfToken.js'

async function requestSubject(method, body, signal) {
  // * 과목 변경·삭제는 같은 CSRF 경계와 기존 /api/subjects 계약을 따른다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/subjects', {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify(body),
    signal,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(typeof result?.error === 'string' ? result.error : '과목 변경에 실패했습니다.')
    error.status = response.status
    throw error
  }
  if (result?.ok !== true) throw new Error('과목 변경 결과를 확인하지 못했습니다.')
  return result
}

export function renameSubject(subjectId, name, signal) {
  return requestSubject('PATCH', { subjectId, name }, signal)
}

export function deleteSubject(subjectId, signal) {
  return requestSubject('DELETE', { subjectId }, signal)
}
