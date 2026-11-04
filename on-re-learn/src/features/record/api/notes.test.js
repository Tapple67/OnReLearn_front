import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getNote, getNotePages, saveNote } from './notes.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('조회는 위치와 취소 신호를 전달하고 명시적 null만 미작성으로 반환한다', async () => {
  const signal = new AbortController().signal
  const note = { id: 'note', page: 2, content: '한글\n ' }
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url, 'https://test.invalid').searchParams.get('materialId'), 'a&b')
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    return Response.json({ note })
  }
  assert.deepEqual(await getNote('a&b', 2, signal), note)
  globalThis.fetch = async () => Response.json({ note: null })
  assert.equal(await getNote('sample', 1), null)
  for (const body of [{}, { note: { ...note, page: 1 } }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getNote('sample', 2), /응답/)
  }
})

test('메모 페이지 목록은 자료와 취소 신호를 전달하고 잘못된 응답을 빈 목록으로 바꾸지 않는다', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    const request = new URL(url, 'https://test.invalid')
    assert.equal(request.pathname, '/api/notes/pages')
    assert.equal(request.searchParams.get('materialId'), 'a&b')
    assert.equal(options.signal, signal)
    assert.equal(options.cache, 'no-store')
    return Response.json({ pages: [3, 4] })
  }
  assert.deepEqual(await getNotePages('a&b', signal), [3, 4])
  for (const body of [{}, { pages: null }, { pages: [0] }, { pages: ['3'] }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getNotePages('sample'), /응답/)
  }
  await assert.rejects(getNotePages(' '), /자료/)
})

test('저장은 CSRF를 전달하고 공백과 빈 내용을 보존한다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const content of ['한글\n ', '']) {
    globalThis.fetch = async (url, options) => {
      if (url === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
      assert.equal(options.method, 'POST')
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
      assert.deepEqual(JSON.parse(options.body), { materialId: 'sample', page: 1, content })
      return Response.json({ ok: true, note: { id: 'note', page: 1, content } })
    }
    assert.equal((await saveNote('sample', 1, content)).content, content)
  }
})

test('조회·저장 실패와 잘못된 저장 응답은 성공으로 처리하지 않는다', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const status of [401, 403, 500]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf'
      ? Response.json({ headerName: 'X-XSRF-TOKEN' }) : Response.json({ error: '실패' }, { status })
    await assert.rejects(getNote('sample', 1))
    await assert.rejects(saveNote('sample', 1, ''))
  }
  globalThis.fetch = async (url) => url === '/api/auth/csrf'
    ? Response.json({ headerName: 'X-XSRF-TOKEN' })
    : Response.json({ ok: true, note: { id: 'note', page: 1, content: 'different' } })
  await assert.rejects(saveNote('sample', 1, ''), /응답/)
})

test('잘못된 입력은 요청 전에 거부하고 취소는 호출자에게 전달한다', async () => {
  globalThis.fetch = async () => assert.fail('입력 오류에서 요청하지 않아야 한다')
  for (const page of [0, -1, 1.5, 2147483648]) await assert.rejects(getNote('sample', page))
  await assert.rejects(saveNote('sample', 1, null))
  await assert.rejects(getNote('', 1))
  const aborted = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw aborted }
  await assert.rejects(getNote('sample', 1), (error) => error === aborted)
})
