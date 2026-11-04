export async function getSubjectWorkspace(query, signal) {
  const selection = new URLSearchParams(query)
  for (const key of ['gradeId', 'subjectId']) {
    if (!selection.get(key)?.trim()) selection.delete(key)
  }
  const search = selection.toString()
  const response = await fetch(`/api/subjects/workspace${search ? `?${search}` : ''}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (response.status === 401) return null
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.error === 'string' ? body.error : '과목 화면을 불러오지 못했습니다.')
  if (!Array.isArray(body?.grades) || !Array.isArray(body?.subjects)) {
    throw new Error('과목 화면 응답이 올바르지 않습니다.')
  }
  return body
}
