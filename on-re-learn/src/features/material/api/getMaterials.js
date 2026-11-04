export async function getMaterials(subjectId, signal) {
  const response = await fetch(`/api/materials?subjectId=${encodeURIComponent(subjectId)}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (response.status === 401) return null
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '자료 목록을 불러오지 못했습니다.')
  if (!Array.isArray(body) || body.some((material) => typeof material?.id !== 'string'
    || !Number.isInteger(material.week) || typeof material.title !== 'string')) {
    throw new Error('자료 목록 형식이 올바르지 않습니다.')
  }
  return body
}
