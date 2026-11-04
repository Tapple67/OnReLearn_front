import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function deleteMaterial(id, signal) {
  const csrf = await getCsrfToken(signal)
  const response = await fetch(`/api/materials/${encodeURIComponent(id)}`, {
    method: 'DELETE', credentials: 'same-origin', signal,
    headers: { Accept: 'application/json', [csrf.headerName]: csrf.token },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || '삭제를 완료하지 못했습니다. 미완료 파일 삭제 목록을 확인해 주세요.')
  if (body?.ok !== true) throw new Error('삭제 결과를 확인하지 못했습니다. 목록을 확인해 주세요.')
}

export async function getPendingDeletions(signal) {
  const response = await fetch('/api/materials/deletions', {
    credentials: 'same-origin', headers: { Accept: 'application/json' }, signal,
  })
  if (response.status === 401) throw new Error('로그인이 필요합니다.')
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || '미완료 파일 삭제 목록을 불러오지 못했습니다.')
  if (!Array.isArray(body) || body.some((item) => typeof item?.materialId !== 'string'
    || typeof item.requestedAt !== 'string' || !Number.isFinite(Date.parse(item.requestedAt)))) {
    throw new Error('미완료 파일 삭제 목록 형식이 올바르지 않습니다.')
  }
  return body
}
