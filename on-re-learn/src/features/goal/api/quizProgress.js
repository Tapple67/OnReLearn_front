const fields = ['todayCount', 'weeklyCount', 'todayPercent', 'weeklyPercent']
const validProgress = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && fields.every((field) => Number.isSafeInteger(value[field]) && value[field] >= 0)
  && value.todayPercent <= 100 && value.weeklyPercent <= 100

export async function getQuizGoalProgress(signal) {
  const response = await fetch('/api/goals/quiz-progress', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '퀴즈 진행률을 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  if (!validProgress(body)) throw new Error('퀴즈 진행률 응답이 올바르지 않습니다.')
  return body
}
