import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { deleteMaterial, getPendingDeletions } from './materialDeletion.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
after(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('삭제는 CSRF를 전송하고 처리 중·저장소 실패를 성공으로 숨기지 않는다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const status of [200, 409, 503]) {
    globalThis.fetch = async (path, options) => {
      if (path === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
      assert.equal(path, '/api/materials/example')
      assert.equal(options.method, 'DELETE')
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
      return Response.json(status === 200 ? { ok: true } : { error: '삭제 실패' }, { status })
    }
    if (status === 200) await deleteMaterial('example')
    else await assert.rejects(deleteMaterial('example'), /삭제 실패/)
  }
})

test('새로 조회한 미완료 목록을 반환하고 인증·형식 오류를 안내한다', async () => {
  const items = [{ materialId: 'example', requestedAt: '2026-10-05T01:00:00Z' }]
  globalThis.fetch = async (path, options) => {
    assert.equal(path, '/api/materials/deletions')
    assert.equal(options.credentials, 'same-origin')
    return Response.json(items)
  }
  assert.deepEqual(await getPendingDeletions(), items)
  globalThis.fetch = async () => Response.json([])
  assert.deepEqual(await getPendingDeletions(), [])
  globalThis.fetch = async () => Response.json({}, { status: 401 })
  await assert.rejects(getPendingDeletions(), /로그인/)
  globalThis.fetch = async () => Response.json([{ materialId: 'example', requestedAt: 'invalid' }])
  await assert.rejects(getPendingDeletions(), /형식/)
})
