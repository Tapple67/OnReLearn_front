import { readGenerationStream } from '../../../shared/api/generationStream.js'
import { getCsrfToken } from '../../auth/api/csrfToken.js'

function validateId(id) {
  if (typeof id !== 'string' || !id.trim()) throw new Error('자료를 선택해 주세요.')
}
function validateSummary(value) {
  if (typeof value?.summaryId !== 'string' || !value.summaryId
    || typeof value.sourceHash !== 'string' || !value.sourceHash
    || typeof value.content !== 'string' || typeof value.adaptive !== 'string'
    || typeof value.reused !== 'boolean') throw new Error('요약 응답이 올바르지 않습니다.')
  return value
}
async function read(response) {
  const body = await response.json().catch(() => null)
  if (response.status === 401) throw new Error('로그인이 필요합니다.')
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '요약을 처리하지 못했습니다. 다시 시도해 주세요.')
  return body
}
export async function getSummary(materialId, signal) {
  validateId(materialId)
  const body = await read(await fetch(`/api/summary/summaries?${new URLSearchParams({ materialId })}`, {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  }))
  // ! Only explicit null means no saved summary; failed reads remain errors.
  return body?.summary === null ? null : validateSummary(body?.summary)
}
export async function generateSummary(materialId, signal, onEvent) {
  validateId(materialId)
  const csrf = await getCsrfToken(signal)
  const body = await (onEvent ? (response) => readGenerationStream(response, onEvent) : read)(await fetch(onEvent ? '/api/summary/summaries/stream' : '/api/summary/summaries', {
    method: 'POST', credentials: 'same-origin', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ materialId }),
  }))
  if (body?.ok !== true) throw new Error('요약 생성 응답이 올바르지 않습니다.')
  return validateSummary(body)
}
