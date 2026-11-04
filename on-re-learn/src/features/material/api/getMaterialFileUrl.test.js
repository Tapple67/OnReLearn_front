import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { getMaterialFileUrl } from './getMaterialFileUrl.js'

const originalFetch = globalThis.fetch
after(() => { globalThis.fetch = originalFetch })

test('owner-only file URL response is requested without browser caching', async () => {
  globalThis.fetch = async (path, options) => {
    assert.equal(path, '/api/materials/file_url?materialId=material%20id')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    return new Response(JSON.stringify({ signedUrl: 'https://storage.example.invalid/private.pdf?token=synthetic' }))
  }
  assert.equal(await getMaterialFileUrl('material id'),
    'https://storage.example.invalid/private.pdf?token=synthetic')
})

test('unsafe or failed URL response is never returned to the link', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ signedUrl: 'javascript:alert(1)' }))
  await assert.rejects(getMaterialFileUrl('material-id'), /안전하지 않은/)
  globalThis.fetch = async () => new Response(JSON.stringify({ error: '자료 접근 권한이 없습니다.' }), { status: 403 })
  await assert.rejects(getMaterialFileUrl('material-id'), /접근 권한/)
})
