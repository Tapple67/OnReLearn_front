import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getQuizGoalProgress } from './quizProgress.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
const progress = { todayCount: 0, weeklyCount: 2, todayPercent: 0, weeklyPercent: 100 }

test('GET requests authenticated uncached progress and preserves zero', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/goals/quiz-progress')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.signal, signal)
    return Response.json(progress)
  }
  assert.deepEqual(await getQuizGoalProgress(signal), progress)
})

test('rejects malformed successful progress instead of treating it as empty', async () => {
  for (const body of [{}, null, { ...progress, todayCount: -1 },
    { ...progress, weeklyCount: '2' }, { ...progress, todayPercent: 101 },
    { ...progress, weeklyPercent: 1.5 }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getQuizGoalProgress(), /응답/)
  }
})

test('keeps HTTP errors and cancellation distinct from zero progress', async () => {
  for (const status of [401, 500]) {
    globalThis.fetch = async () => Response.json({ error: 'synthetic' }, { status })
    await assert.rejects(getQuizGoalProgress(), (error) => error.status === status)
  }
  const abort = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw abort }
  await assert.rejects(getQuizGoalProgress(), (error) => error === abort)
  globalThis.fetch = async () => ({ ok: true, json: async () => { throw abort } })
  await assert.rejects(getQuizGoalProgress(), (error) => error === abort)
})
