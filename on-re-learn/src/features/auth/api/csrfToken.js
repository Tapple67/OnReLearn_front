export async function getCsrfToken(signal) {
  // * 상태 변경 직전에 CSRF 쿠키를 받고 서버가 지정한 헤더 이름을 확인한다.
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) throw new Error('요청 보안을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  const body = await response.json().catch(() => null)
  if (body?.headerName !== 'X-XSRF-TOKEN') {
    throw new Error('요청 보안 응답이 올바르지 않습니다.')
  }
  // ! Spring Security SPA 방식은 응답 본문의 마스킹된 값이 아닌 쿠키의 원본 값을 요구한다.
  const cookie = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))
  if (!cookie) throw new Error('요청 보안 쿠키를 받지 못했습니다.')
  return { headerName: body.headerName, token: decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) }
}
