const validId = (value) => typeof value === 'string' && value.trim().length > 0
const completed = new Set(['SUBMITTED', 'GRADED'])

export async function getRecentQuiz(signal) {
  const response = await fetch('/api/quiz/recent', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '최근 퀴즈를 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  if (!Array.isArray(body) || body.length > 5 || !body.every((item) =>
    item && validId(item.attemptId) && validId(item.quizSetId)
    && typeof item.title === 'string' && item.title.trim()
    && (item.status === 'IN_PROGRESS' || completed.has(item.status))
    && typeof item.startedAt === 'string' && !Number.isNaN(Date.parse(item.startedAt)))) {
    throw new Error('최근 퀴즈 응답이 올바르지 않습니다.')
  }
  return body
}
