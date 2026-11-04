import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getMaterialGoalProgress } from './materialProgress.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

test('자료 진행률은 무캐시로 조회하고 0을 보존한다', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/goals/material-progress')
    assert.equal(options.cache, 'no-store')
    return { ok: true, json: async () => ({ todayCount: 0, weeklyCount: 2, todayPercent: 0, weeklyPercent: 13 }) }
  }
  assert.equal((await getMaterialGoalProgress()).weeklyCount, 2)
})

test('오류와 잘못된 진행률을 빈 통계로 바꾸지 않는다', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) })
  await assert.rejects(getMaterialGoalProgress(), (error) => error.status === 401)
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ todayCount: 1 }) })
  await assert.rejects(getMaterialGoalProgress(), /응답/)
})
