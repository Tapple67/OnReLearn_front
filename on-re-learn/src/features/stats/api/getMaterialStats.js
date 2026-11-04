const validId = (value) => typeof value === 'string' && value.trim().length > 0
const count = (value) => Number.isSafeInteger(value) && value >= 0
const rate = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const keys = (value, expected) => object(value) && expected.every((key) => Object.hasOwn(value, key))
const types = ['mcq', 'tf', 'short']
const purposes = ['GENERAL', 'WRONG_REVIEW', 'WEAK_TOPIC']

function invalid() { return new Error('자료 통계 응답이 올바르지 않습니다.') }

function validateStats(value, materialId) {
  if (!keys(value, ['material', 'summary', 'understanding', 'typeStats', 'purposeStats',
    'trend', 'weakTopics', 'recommendations'])) throw invalid()
  const material = value.material
  if (material?.id !== materialId.trim() || typeof material.title !== 'string' || !count(material.week)
    || typeof material.subjectName !== 'string' || !count(material.grade?.year)
    || !count(material.grade?.term)) throw invalid()
  const summary = value.summary
  if (!keys(summary, ['totalAttempts', 'totalQuestions', 'totalCorrect', 'totalWrong',
    'accuracy', 'averageScore', 'bestScore', 'latestScore'])
    || !['totalAttempts', 'totalQuestions', 'totalCorrect', 'totalWrong', 'bestScore', 'latestScore']
      .every((key) => count(summary[key]))
    || !rate(summary.accuracy) || typeof summary.averageScore !== 'number'
    || !Number.isFinite(summary.averageScore) || summary.averageScore < 0) throw invalid()
  if (!keys(value.understanding, ['level', 'label', 'message'])
    || !['NONE', 'LOW', 'MID_LOW', 'MID_HIGH', 'HIGH'].includes(value.understanding.level)
    || typeof value.understanding.label !== 'string'
    || typeof value.understanding.message !== 'string') throw invalid()
  for (const type of types) {
    const stat = value.typeStats?.[type]
    if (!keys(stat, ['total', 'correct', 'wrong', 'accuracy'])
      || !count(stat.total) || !count(stat.correct) || !count(stat.wrong) || !rate(stat.accuracy)) throw invalid()
  }
  for (const purpose of purposes) {
    const stat = value.purposeStats?.[purpose]
    if (!keys(stat, ['attempts', 'total', 'correct', 'wrong', 'accuracy'])
      || !count(stat.attempts) || !count(stat.total) || !count(stat.correct)
      || !count(stat.wrong) || !rate(stat.accuracy)) throw invalid()
  }
  if (!Array.isArray(value.trend) || !Array.isArray(value.weakTopics)
    || !Array.isArray(value.recommendations)
    || !value.recommendations.every((message) => typeof message === 'string')) throw invalid()
  for (const row of value.trend) {
    if (!validId(row?.attemptId) || !(row.submittedAt === null
      || (typeof row.submittedAt === 'string' && Number.isFinite(Date.parse(row.submittedAt))))
      || !count(row.score) || !count(row.maxScore) || !rate(row.accuracy)
      || !purposes.includes(row.purpose)) throw invalid()
  }
  for (const topic of value.weakTopics) {
    if (typeof topic?.topic !== 'string' || !topic.topic || !count(topic.total)
      || !count(topic.correct) || !count(topic.wrong) || !rate(topic.accuracy)) throw invalid()
  }
  // * Empty statistics are a valid response. A failed read never becomes an empty result.
  return value
}

export async function getMaterialStats(materialId, signal) {
  if (!validId(materialId)) throw new Error('자료를 선택해 주세요.')
  const response = await fetch(`/api/stats/material?${new URLSearchParams({ materialId })}`, {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  })
  let body
  try { body = await response.json() } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  if (!response.ok) {
    const error = new Error(response.status === 401 ? '로그인이 필요합니다.'
      : typeof body?.error === 'string' ? body.error : '자료 통계를 불러오지 못했습니다.')
    error.status = response.status
    throw error
  }
  return validateStats(body, materialId)
}
