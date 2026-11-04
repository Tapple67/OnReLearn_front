export async function fetchSystemHealth(signal) {
  const response = await fetch('/api/system/health', {
    signal,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error('서버 또는 데이터베이스 연결을 확인해 주세요.')
  const body = await response.json()
  if (typeof body !== 'object' || body === null || !('status' in body) || body.status !== 'UP') {
    throw new Error('서버가 아직 준비되지 않았습니다.')
  }
  return { status: 'UP' }
}
