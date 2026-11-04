import { getCsrfToken } from './csrfToken.js'

export async function registerAccount({ email, password }, signal) {
  // * 가입도 상태 변경 요청이므로 CSRF 쿠키/헤더를 먼저 준비한다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ email, password }),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(typeof body?.error === 'string' ? body.error : '회원가입에 실패했습니다. 다시 시도해 주세요.')
  }
  if (body?.ok !== true) throw new Error('회원가입 결과를 확인하지 못했습니다.')
}
