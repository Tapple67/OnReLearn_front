import { getCsrfToken } from '../../auth/api/csrfToken.js'

export const goalFields = ['dailyQuizGoal', 'weeklyQuizGoal', 'dailyMaterialGoal', 'weeklyMaterialGoal']
const validNumber = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 2147483647
const validGoal = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && goalFields.every((field) => validNumber(value[field]))

async function read(response) {
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '목표를 처리하지 못했습니다. 다시 시도해 주세요.')
    error.status = response.status
    throw error
  }
  if (!validGoal(body?.goal)) throw new Error('목표 응답이 올바르지 않습니다.')
  return body.goal
}

export async function getGoal(signal) {
  return read(await fetch('/api/goals', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  }))
}

export async function saveGoal(input, signal) {
  if (!validGoal(input)) throw new Error('목표는 0 이상의 정수여야 합니다.')
  // * Snapshot the four fields before the asynchronous CSRF request.
  const payload = JSON.stringify(Object.fromEntries(goalFields.map((field) => [field, input[field]])))
  const csrf = await getCsrfToken(signal)
  return read(await fetch('/api/goals', {
    method: 'PUT', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json',
      [csrf.headerName]: csrf.token },
    body: payload,
  }))
}
