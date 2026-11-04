const states = new Set(['NOT_SCHEDULED', 'PENDING', 'RUNNING', 'DONE', 'FAILED'])

export async function getMaterialStatus(materialId, signal) {
  const response = await fetch(`/api/materials/status?materialId=${encodeURIComponent(materialId)}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  })
  if (response.status === 401) return null
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '처리 상태를 불러오지 못했습니다.')
  // ! 잘못된 서버 응답을 완료로 표시하면 미처리 PDF를 학습 자료로 오인할 수 있다.
  if (body?.materialId !== materialId || !states.has(body.status)
    || !Number.isInteger(body.attempts) || body.attempts < 0
    || !Number.isInteger(body.maxAttempts) || body.maxAttempts < 0
    || body.attempts > body.maxAttempts) {
    throw new Error('처리 상태 형식이 올바르지 않습니다.')
  }
  return body
}
