import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getRecentMaterialStudy } from './recentMaterialStudy.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

test('최근 자료 20건 조회에서 삭제 자료의 링크 없음이 보존된다', async () => {
  const items = [{ materialId: 'm', subjectId: null, title: '삭제된 자료',
    studyDate: '2026-10-22', lastAt: '2026-10-22T00:00:00Z' }]
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/activity/material-study/recent')
    assert.equal(options.cache, 'no-store')
    return { ok: true, json: async () => items }
  }
  assert.deepEqual(await getRecentMaterialStudy(), items)
})

test('조회 실패와 과다·잘못된 응답은 빈 기록으로 취급하지 않는다', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) })
  await assert.rejects(getRecentMaterialStudy(), (error) => error.status === 401)
  globalThis.fetch = async () => ({ ok: true, json: async () => Array(21).fill({}) })
  await assert.rejects(getRecentMaterialStudy(), /응답/)
})
