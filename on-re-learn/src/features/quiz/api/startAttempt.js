import { getCsrfToken } from '../../auth/api/csrfToken.js'

const validId = (value) => typeof value === 'string' && value.trim().length > 0
const nullableText = (value) => value === null || typeof value === 'string'
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
function invalid() { return new Error('풀이 시작 응답이 올바르지 않습니다.') }

function validateStarted(body, quizSetId) {
  const set = body?.quizSet
  if (!validId(body?.attemptId) || set?.id !== quizSetId.trim() || !nullableText(set.title)
    || !Array.isArray(set.items) || !Array.isArray(body.existingAnswers)) throw invalid()
  const ids = new Set()
  const items = set.items.map((item) => {
    if (!validId(item?.id) || ids.has(item.id) || !Number.isInteger(item.order) || item.order < 0
      || !['mcq', 'tf', 'short'].includes(item.type) || typeof item.question !== 'string'
      || !Number.isInteger(item.points) || item.points < 0 || !nullableText(item.topic)
      || !(item.choices === null || (Array.isArray(item.choices) && item.choices.every((c) => typeof c === 'string')))
      || (item.type === 'mcq' && !item.choices?.length)) throw invalid()
    ids.add(item.id)
    // ! Only question fields enter the solving view; answer keys and explanations belong to results.
    const { id, order, type, question, choices, topic, points } = item
    return { id, order, type, question, choices, topic, points }
  })
  const answered = new Set()
  const existingAnswers = body.existingAnswers.map((answer) => {
    if (!ids.has(answer?.quizItemId) || answered.has(answer.quizItemId)
      || !(answer.response === null || object(answer.response))
      || !validId(answer.updatedAt) || !Number.isFinite(Date.parse(answer.updatedAt))) throw invalid()
    answered.add(answer.quizItemId)
    // * Preserve saved JSON, including false, zero, empty text and legacy null, without coercion.
    return { quizItemId: answer.quizItemId, response: answer.response, updatedAt: answer.updatedAt }
  })
  return { status: 'ready', attemptId: body.attemptId, quizSet: { id: set.id, title: set.title, items }, existingAnswers }
}

export async function startAttempt(quizSetId, signal) {
  if (!validId(quizSetId)) throw new Error('퀴즈를 선택해 주세요.')
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/attempt/start', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ quizSetId }),
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  // * A completed attempt is a navigation outcome, but other conflicts remain failures.
  if (response.status === 409 && body?.code === 'ALREADY_SUBMITTED' && validId(body.attemptId)) {
    return { status: 'already-submitted', attemptId: body.attemptId }
  }
  if (response.status === 401) throw new Error('로그인이 필요합니다.')
  if (!response.ok) throw new Error(typeof body?.error === 'string'
    ? body.error : '풀이를 시작하지 못했습니다. 다시 시도해 주세요.')
  return validateStarted(body, quizSetId)
}
