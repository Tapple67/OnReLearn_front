import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getMyPageQuiz } from './myPage.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
const quiz = {
  totalQuizCount: 0, accuracy: 0, subjectStats: [{ name: '빈 과목', rate: 0 }],
  chartData: Array.from({ length: 7 }, (_, i) => ({ label: `10.${String(i + 1).padStart(2, '0')}`, rate: 0 })),
  recentItems: [], studyRecords: [],
}

test('GET uses authenticated no-store request and preserves empty quiz history', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/mypage')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.signal, signal)
    return Response.json({ email: 'test@example.invalid', quiz })
  }
  assert.deepEqual(await getMyPageQuiz(signal), quiz)
})

test('keeps zero score and recent records but rejects malformed success', async () => {
  const record = { type: '퀴즈', title: '수학 - 자료', right: '0/100', date: '10.19', createdAt: '2026-10-19T02:00:00Z' }
  const filled = { ...quiz, totalQuizCount: 1, recentItems: [record], studyRecords: [record] }
  globalThis.fetch = async () => Response.json({ email: 'test@example.invalid', quiz: filled })
  assert.deepEqual(await getMyPageQuiz(), filled)
  for (const value of [null, {}, { ...quiz, accuracy: -1 }, { ...quiz, chartData: [] },
    { ...quiz, recentItems: [{ ...record, title: null }] }]) {
    globalThis.fetch = async () => Response.json({ email: 'test@example.invalid', quiz: value })
    await assert.rejects(getMyPageQuiz(), /응답/)
  }
})

test('HTTP errors and cancellation stay distinct from empty state', async () => {
  for (const status of [401, 500]) {
    globalThis.fetch = async () => Response.json({ error: 'synthetic' }, { status })
    await assert.rejects(getMyPageQuiz(), (error) => error.status === status)
  }
  const abort = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw abort }
  await assert.rejects(getMyPageQuiz(), (error) => error === abort)
})
