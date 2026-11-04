export async function getHome(signal) {
  const response = await fetch('/api/home', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('학습 홈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
  const body = await response.json().catch(() => null)
  if (!Array.isArray(body?.grades) || (body.currentGrade !== null && typeof body.currentGrade?.id !== 'string')) {
    throw new Error('학습 홈 응답이 올바르지 않습니다.')
  }
  return body
}
