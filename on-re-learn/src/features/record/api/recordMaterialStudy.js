import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function recordMaterialStudy(materialId, signal) {
  if (typeof materialId !== 'string' || !materialId.trim()) throw new Error('자료 ID가 올바르지 않습니다.')
  const csrf = await getCsrfToken(signal)
  const response = await fetch('/api/activity/material-study', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ materialId }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '학습 활동을 기록하지 못했습니다.')
  if (body?.ok !== true) throw new Error('학습 활동 응답이 올바르지 않습니다.')
}
