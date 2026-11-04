import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function changeCurrentGrade(gradeId, signal) {
  // * 상태 변경 직전에 CSRF 쿠키를 받고 기존 PATCH /api/grades 계약을 사용한다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/grades', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ gradeId }),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '학기 변경에 실패했습니다.')
  if (body?.ok !== true) throw new Error('학기 변경 결과를 확인하지 못했습니다.')
}
