import { getCsrfToken } from '../../auth/api/csrfToken.js'

const validId = (value) => typeof value === 'string' && value.trim().length > 0
function validateId(value) {
  if (!validId(value)) throw new Error('풀이와 문항을 확인해 주세요.')
}
function validateAnswer(item, response) {
  if (!response || typeof response !== 'object' || Array.isArray(response)) throw new Error('답안을 확인해 주세요.')
  const valid = item.type === 'mcq'
    ? response.selectedIndex === null || (Number.isInteger(response.selectedIndex)
      && response.selectedIndex >= 0 && Array.isArray(item.choices) && response.selectedIndex < item.choices.length)
    : item.type === 'tf' ? response.value === null || typeof response.value === 'boolean'
      : item.type === 'short' && typeof response.text === 'string'
  if (!valid) throw new Error('답안을 확인해 주세요.')
}
async function post(path, payload, signal) {
  // * Snapshot before the CSRF request so edits during its await cannot change this save.
  const encoded = JSON.stringify(payload)
  const csrf = await getCsrfToken(signal)
  const response = await fetch(path, {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
    body: encoded,
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '답안 처리를 완료하지 못했습니다. 다시 확인해 주세요.')
    // ! A conflict is not a successful save/submit. Let the UI offer result lookup explicitly.
    error.status = response.status
    throw error
  }
  if (body?.ok !== true) throw new Error('답안 처리 응답이 올바르지 않습니다.')
  return body
}

export async function saveAnswer(attemptId, item, response, signal) {
  validateId(attemptId)
  validateId(item?.id)
  validateAnswer(item, response)
  await post('/api/attempt/answer', { attemptId, quizItemId: item.id, response }, signal)
  return { ok: true }
}

export async function submitAttempt(attemptId, signal) {
  validateId(attemptId)
  const body = await post('/api/attempt/submit', { attemptId }, signal)
  if (body.attemptId !== attemptId || !Number.isInteger(body.score)
    || ![0, 100].includes(body.maxScore) || body.score < 0 || body.score > body.maxScore) {
    throw new Error('제출 결과 응답이 올바르지 않습니다.')
  }
  return { ok: true, attemptId: body.attemptId, score: body.score, maxScore: body.maxScore }
}
