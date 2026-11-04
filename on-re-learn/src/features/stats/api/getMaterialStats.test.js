import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getMaterialStats } from './getMaterialStats.js'

const originalFetch = globalThis.fetch
const emptyAccuracy = () => ({ total: 0, correct: 0, wrong: 0, accuracy: 0 })
const emptyPurpose = () => ({ attempts: 0, ...emptyAccuracy() })
const sample = () => ({
  material: { id: 'm&1', title: 'Lecture', week: 3, subjectName: 'Statistics',
    grade: { year: 2, term: 1 } },
  summary: { totalAttempts: 0, totalQuestions: 0, totalCorrect: 0, totalWrong: 0,
    accuracy: 0, averageScore: 0, bestScore: 0, latestScore: 0 },
  understanding: { level: 'NONE', label: '통계 없음', message: '아직 제출된 퀴즈 결과가 없습니다.' },
  typeStats: { mcq: emptyAccuracy(), tf: emptyAccuracy(), short: emptyAccuracy() },
  purposeStats: { GENERAL: emptyPurpose(), WRONG_REVIEW: emptyPurpose(), WEAK_TOPIC: emptyPurpose() },
  trend: [], weakTopics: [], recommendations: ['먼저 이 자료에 대해 퀴즈를 풀어보세요.'],
})
afterEach(() => { globalThis.fetch = originalFetch })

test('GET encodes material ID, uses no-store and preserves explicit empty statistics', async () => {
  const data = sample()
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    const parsed = new URL(url, 'https://test.invalid')
    assert.equal(parsed.pathname, '/api/stats/material')
    assert.equal(parsed.searchParams.get('materialId'), 'm&1')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.signal, signal)
    assert.deepEqual(options.headers, { Accept: 'application/json' })
    return Response.json(data)
  }
  assert.deepEqual(await getMaterialStats('m&1', signal), data)
})

test('preserves zero score, nullable date, all purpose counts, weak topics and recommendations', async () => {
  const data = sample()
  Object.assign(data.summary, { totalAttempts: 1, totalQuestions: 2, totalWrong: 2 })
  data.understanding.level = 'LOW'
  data.typeStats.tf = { total: 2, correct: 0, wrong: 2, accuracy: 0 }
  data.purposeStats.WEAK_TOPIC = { attempts: 1, total: 2, correct: 0, wrong: 2, accuracy: 0 }
  data.trend = [{ attemptId: 'a', submittedAt: null, score: 0, maxScore: 100,
    accuracy: 0, purpose: 'WEAK_TOPIC' }]
  data.weakTopics = [{ topic: '기타 개념', total: 2, correct: 0, wrong: 2, accuracy: 0 }]
  data.recommendations = ['기본 개념 복습', '"기타 개념" 주제를 점검해보세요.']
  globalThis.fetch = async () => Response.json(data)
  assert.deepEqual(await getMaterialStats('m&1'), data)
})

test('rejects malformed, incomplete or mismatched successful responses', async () => {
  for (const mutate of [
    (data) => { data.material.id = 'other' },
    (data) => { delete data.summary.averageScore },
    (data) => { data.summary.accuracy = '0' },
    (data) => { data.purposeStats.WEAK_TOPIC = null },
    (data) => { data.trend = [{ attemptId: 'a', submittedAt: 'invalid', score: 0,
      maxScore: 100, accuracy: 0, purpose: 'GENERAL' }] },
    (data) => { data.weakTopics = [{ topic: '', total: 2, correct: 0, wrong: 2, accuracy: 0 }] },
    (data) => { data.recommendations = null },
  ]) {
    const data = sample(); mutate(data)
    globalThis.fetch = async () => Response.json(data)
    await assert.rejects(getMaterialStats('m&1'), /응답/)
  }
  globalThis.fetch = async () => new Response('invalid JSON')
  await assert.rejects(getMaterialStats('m&1'), /응답/)
})

test('input, HTTP errors and cancellation remain distinct from empty statistics', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch')
  for (const id of [null, '', ' ', 5]) await assert.rejects(getMaterialStats(id))
  for (const status of [400, 401, 403, 500, 503]) {
    globalThis.fetch = async () => Response.json({ error: 'synthetic failure' }, { status })
    await assert.rejects(getMaterialStats('m&1'), (error) => error.status === status)
  }
  const abort = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw abort }
  await assert.rejects(getMaterialStats('m&1'), (error) => error === abort)
  globalThis.fetch = async () => ({ ok: true, json: async () => { throw abort } })
  await assert.rejects(getMaterialStats('m&1'), (error) => error === abort)
})
