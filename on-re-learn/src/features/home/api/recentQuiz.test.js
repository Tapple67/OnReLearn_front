import assert from 'node:assert/strict'
import test from 'node:test'
import { getRecentQuiz } from './recentQuiz.js'

test('recent quiz preserves in-progress and completed destinations', async () => {
  const original = globalThis.fetch
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, '/api/quiz/recent')
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.cache, 'no-store')
      return { ok: true, json: async () => [
        { attemptId: 'a1', quizSetId: 'q1', title: '연습', status: 'IN_PROGRESS', startedAt: '2026-10-28T00:00:00Z' },
        { attemptId: 'a2', quizSetId: 'q2', title: '복습', status: 'GRADED', startedAt: '2026-10-27T00:00:00Z' },
      ] }
    }
    const items = await getRecentQuiz()
    assert.deepEqual(items.map((item) => item.status), ['IN_PROGRESS', 'GRADED'])
    globalThis.fetch = async () => ({ ok: true, json: async () => [{ attemptId: 'a', quizSetId: 'q', title: 'x', status: 'INVALID', startedAt: '2026-10-28T00:00:00Z' }] })
    await assert.rejects(getRecentQuiz(), /응답이 올바르지/)
  } finally { globalThis.fetch = original }
})
