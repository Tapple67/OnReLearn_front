export async function getCurrentMember(signal) {
  const response = await fetch('/api/auth/me', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('로그인 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  const body = await response.json().catch(() => null)
  if (typeof body?.id !== 'string' || typeof body?.email !== 'string') {
    throw new Error('로그인 상태 응답이 올바르지 않습니다.')
  }
  return body
}
