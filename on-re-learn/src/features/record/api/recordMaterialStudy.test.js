import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { recordMaterialStudy } from './recordMaterialStudy.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
afterEach(() => { globalThis.fetch = originalFetch; globalThis.document = originalDocument })

test('렌더 성공 활동은 CSRF를 붙여 자료 ID만 기록한다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (url.includes('csrf')) return { ok: true, json: async () => ({ headerName: 'X-XSRF-TOKEN' }) }
    return { ok: true, json: async () => ({ ok: true }) }
  }
  await recordMaterialStudy('material')
  assert.equal(calls.at(-1).url, '/api/activity/material-study')
  assert.equal(calls.at(-1).options.method, 'POST')
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { materialId: 'material' })
  assert.equal(calls.at(-1).options.headers['X-XSRF-TOKEN'], 'synthetic')
})

test('기록 실패는 성공으로 처리하지 않는다', async () => {
  await assert.rejects(recordMaterialStudy(' '), /자료 ID/)
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  globalThis.fetch = async (url) => url.includes('csrf')
    ? { ok: true, json: async () => ({ headerName: 'X-XSRF-TOKEN' }) }
    : { ok: false, json: async () => ({ error: '실패' }) }
  await assert.rejects(recordMaterialStudy('material'), /실패/)
})
