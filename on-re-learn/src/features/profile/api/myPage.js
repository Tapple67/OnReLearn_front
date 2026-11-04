const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0
const text = (value) => typeof value === 'string'
const recent = (value) => value && text(value.type) && text(value.title)
  && text(value.right) && text(value.date) && text(value.createdAt)

function validQuiz(quiz) {
  return quiz && nonnegative(quiz.totalQuizCount) && nonnegative(quiz.accuracy)
    && quiz.accuracy <= 100 && Array.isArray(quiz.subjectStats)
    && quiz.subjectStats.every((row) => row && text(row.name) && nonnegative(row.rate))
    && Array.isArray(quiz.chartData) && quiz.chartData.length === 7
    && quiz.chartData.every((row) => row && text(row.label) && nonnegative(row.rate))
    && Array.isArray(quiz.recentItems) && quiz.recentItems.length <= 6
    && quiz.recentItems.every(recent)
    && Array.isArray(quiz.studyRecords) && quiz.studyRecords.length <= 5
    && quiz.studyRecords.every(recent)
}

export async function getMyPageQuiz(signal) {
  const response = await fetch('/api/mypage', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '마이페이지를 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  if (!text(body?.email) || !validQuiz(body?.quiz))
    throw new Error('마이페이지 응답이 올바르지 않습니다.')
  return body.quiz
}
