import { getCsrfToken } from '../../auth/api/csrfToken.js'

export async function updateMaterial(materialId, { title, week }, signal) {
  const csrf = await getCsrfToken(signal)
  const response = await fetch(`/api/materials/${encodeURIComponent(materialId)}`, {
    method: 'PATCH', credentials: 'same-origin', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ title, week }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '자료를 수정하지 못했습니다.')
  if (body?.ok !== true || body.material?.id !== materialId) throw new Error('자료 수정 응답이 올바르지 않습니다.')
  return body.material
}
