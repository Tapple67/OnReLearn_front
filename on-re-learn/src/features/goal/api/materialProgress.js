const fields = ['todayCount', 'weeklyCount', 'todayPercent', 'weeklyPercent']

export async function getMaterialGoalProgress(signal) {
  const response = await fetch('/api/goals/material-progress', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '자료 진행률을 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)
    || !fields.every((field) => Number.isSafeInteger(body[field]) && body[field] >= 0)
    || body.todayPercent > 100 || body.weeklyPercent > 100) {
    throw new Error('자료 진행률 응답이 올바르지 않습니다.')
  }
  return body
}
