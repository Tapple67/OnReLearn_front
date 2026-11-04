import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { getMaterialStatus } from './getMaterialStatus.js'

const originalFetch = globalThis.fetch
after(() => { globalThis.fetch = originalFetch })

test('owner status is fetched without cache and checked before display', async () => {
  globalThis.fetch = async (path, options) => {
    assert.equal(path, '/api/materials/status?materialId=material%20id')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    return new Response(JSON.stringify({ materialId: 'material id', status: 'PENDING', attempts: 0, maxAttempts: 3 }))
  }
  assert.equal((await getMaterialStatus('material id')).status, 'PENDING')
})

test('authentication, ownership and invalid results stay distinct from completed state', async () => {
  globalThis.fetch = async () => new Response(null, { status: 401 })
  assert.equal(await getMaterialStatus('material-id'), null)
  globalThis.fetch = async () => new Response(JSON.stringify({ error: '접근 권한이 없습니다.' }), { status: 403 })
  await assert.rejects(getMaterialStatus('material-id'), /접근 권한/)
  globalThis.fetch = async () => new Response(JSON.stringify({ materialId: 'other', status: 'DONE', attempts: 1, maxAttempts: 3 }))
  await assert.rejects(getMaterialStatus('material-id'), /형식이 올바르지/)
})
