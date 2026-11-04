import { getCsrfToken } from './csrfToken.js'

export async function loginAccount({ email, password }, signal) {
  // * CSRF 확인 뒤 자격 증명을 전송한다. JWT는 브라우저의 HTTP-only 쿠키에만 둔다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ email, password }),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(typeof body?.error === 'string' ? body.error : '로그인에 실패했습니다. 다시 시도해 주세요.')
  }
  if (body?.ok !== true) throw new Error('로그인 결과를 확인하지 못했습니다.')
}
