function valid(item) {
  return item && typeof item === 'object' && !Array.isArray(item)
    && typeof item.materialId === 'string' && item.materialId.length > 0
    && (item.subjectId === null || typeof item.subjectId === 'string')
    && typeof item.title === 'string' && item.title.length > 0
    && /^\d{4}-\d{2}-\d{2}$/.test(item.studyDate)
    && typeof item.lastAt === 'string' && !Number.isNaN(Date.parse(item.lastAt))
}

export async function getRecentMaterialStudy(signal) {
  const response = await fetch('/api/activity/material-study/recent', {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '최근 자료 학습을 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  if (!Array.isArray(body) || body.length > 20 || !body.every(valid))
    throw new Error('최근 자료 학습 응답이 올바르지 않습니다.')
  return body
}
