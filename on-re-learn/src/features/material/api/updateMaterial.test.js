import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { updateMaterial } from './updateMaterial.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
after(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('수정 요청은 CSRF 쿠키와 정수 주차를 보내고 저장된 자료를 반환한다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic-token' }
  const material = { id: 'sample', title: '수정 제목', week: 2 }
  globalThis.fetch = async (path, options) => {
    if (path === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
    assert.equal(path, '/api/materials/sample')
    assert.equal(options.method, 'PATCH')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic-token')
    assert.deepEqual(JSON.parse(options.body), { title: '수정 제목', week: 2 })
    return Response.json({ ok: true, material })
  }
  assert.deepEqual(await updateMaterial('sample', material), material)
})

test('권한·중복 실패는 오류로 전달하고 잘못된 성공 응답을 거부한다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic-token' }
  for (const status of [403, 409]) {
    globalThis.fetch = async (path) => path === '/api/auth/csrf'
      ? Response.json({ headerName: 'X-XSRF-TOKEN' })
      : Response.json({ error: '수정할 수 없습니다.' }, { status })
    await assert.rejects(updateMaterial('sample', { title: '제목', week: 1 }), /수정할 수 없습니다/)
  }
  globalThis.fetch = async (path) => path === '/api/auth/csrf'
    ? Response.json({ headerName: 'X-XSRF-TOKEN' })
    : Response.json({ ok: true, material: { id: 'different' } })
  await assert.rejects(updateMaterial('sample', { title: '제목', week: 1 }), /응답이 올바르지/)
})
