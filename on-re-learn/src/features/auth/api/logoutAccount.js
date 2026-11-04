import { getCsrfToken } from './csrfToken.js'

export async function logoutAccount(signal) {
  // * 만료된 JWT가 있어도 로그아웃 요청의 CSRF 검사는 유지한다.
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', [csrf.headerName]: csrf.token },
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || body?.ok !== true) {
    throw new Error('로그아웃에 실패했습니다. 다시 시도해 주세요.')
  }
}
