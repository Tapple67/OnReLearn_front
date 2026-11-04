const validId = (value) => typeof value === 'string' && value.trim().length > 0
const text = (value) => value === null || typeof value === 'string'
const count = (value) => Number.isSafeInteger(value) && value >= 0
const nullableCount = (value) => value === null || count(value)
const timestamp = (value) => validId(value) && Number.isFinite(Date.parse(value))
const nullableTime = (value) => value === null || timestamp(value)
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const nullableObject = (value) => value === null || object(value)

function validateResult(value, attemptId) {
  // ! Never accept an unfinished attempt as a result, even if the response contains answer keys.
  if (value?.id !== attemptId.trim() || !['SUBMITTED', 'GRADED'].includes(value.status)
    || !nullableCount(value.score) || !nullableCount(value.maxScore)
    || !timestamp(value.startedAt) || !nullableTime(value.submittedAt) || !nullableTime(value.gradedAt)
    || !validId(value.quizSet?.id) || !validId(value.quizSet.materialId) || !text(value.quizSet.title)
    || !Array.isArray(value.quizSet.items) || !Array.isArray(value.answers)) throw invalid()
  const ids = new Set()
  for (const item of value.quizSet.items) {
    if (!validId(item?.id) || ids.has(item.id) || !count(item.order)
      || !['mcq', 'tf', 'short'].includes(item.type) || typeof item.question !== 'string'
      || !count(item.points) || !text(item.topic) || !text(item.explanation)
      || !nullableObject(item.answerKey)
      || !(item.choices === null || (Array.isArray(item.choices) && item.choices.every((c) => typeof c === 'string')))) throw invalid()
    ids.add(item.id)
  }
  const answered = new Set()
  for (const answer of value.answers) {
    if (!ids.has(answer?.quizItemId) || answered.has(answer.quizItemId) || !nullableObject(answer.response)
      || !(answer.isCorrect === null || typeof answer.isCorrect === 'boolean')
      || !nullableCount(answer.earned) || !text(answer.feedback)) throw invalid()
    answered.add(answer.quizItemId)
  }
  // * Preserve nullable legacy values and JSON as returned; a result read must not regrade answers.
  return value
}
function invalid() { return new Error('풀이 결과 응답이 올바르지 않습니다.') }

export async function getAttemptResult(attemptId, signal) {
  if (!validId(attemptId)) throw new Error('풀이를 선택해 주세요.')
  const response = await fetch(`/api/attempt/result?${new URLSearchParams({ attemptId })}`, {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '풀이 결과를 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  return validateResult(body?.attempt, attemptId)
}
