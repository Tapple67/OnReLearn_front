import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { renameQuizSet } from './quizSets.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const set = { id: 'q', title: '새  제목', createdAt: '2026-10-11T02:00:00Z' }
const csrf = () => Response.json({ headerName: 'X-XSRF-TOKEN' })
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('rename trims input, preserves internal whitespace and forwards PATCH/CSRF/no-store/signal', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic%20token' }
  const signal = new AbortController().signal
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push(url)
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'same-origin')
    if (url === '/api/auth/csrf') return csrf()
    assert.equal(options.method, 'PATCH')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic token')
    assert.deepEqual(JSON.parse(options.body), { quizSetId: 'q', title: set.title })
    return Response.json({ ok: true, quizSet: set })
  }
  assert.deepEqual(await renameQuizSet(' q ', '\u00a0 새  제목 \uFEFF', signal), set)
  assert.deepEqual(calls, ['/api/auth/csrf', '/api/quiz/quiz-sets'])
})

test('invalid input prevents fetch, 100 UTF-16 units pass and CSRF failure prevents PATCH', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch')
  for (const id of [null, 0, {}, '', ' ']) await assert.rejects(renameQuizSet(id, 'Title'))
  for (const title of [null, 1, false, {}, '', ' \u00a0', '가'.repeat(101), '😀'.repeat(51)])
    await assert.rejects(renameQuizSet('q', title), /1~100/)
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const title of ['가'.repeat(100), '😀'.repeat(50)]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf()
      : Response.json({ ok: true, quizSet: { ...set, title } })
    assert.equal((await renameQuizSet('q', title)).title, title)
  }
  globalThis.document = { cookie: '' }
  globalThis.fetch = async (url) => { assert.equal(url, '/api/auth/csrf'); return csrf() }
  await assert.rejects(renameQuizSet('q', 'Title'))
})

test('invalid success responses and HTTP failures cannot be treated as saved titles', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const body of [{}, { ok: false, quizSet: set }, { ok: true, quizSet: null },
    ...[{ id: 'other' }, { title: null }, { title: '' }, { title: 'a'.repeat(101) }, { createdAt: 'invalid' }]
      .map((change) => ({ ok: true, quizSet: { ...set, ...change } }))]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : Response.json(body)
    await assert.rejects(renameQuizSet('q', 'Title'), /수정 응답/)
  }
  for (const status of [400, 401, 403, 409, 500]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf()
      : Response.json({ error: 'synthetic failure' }, { status })
    await assert.rejects(renameQuizSet('q', 'Title'), status === 401 ? /로그인/ : /synthetic failure/)
  }
  globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : new Response('invalid JSON')
  await assert.rejects(renameQuizSet('q', 'Title'), /수정 응답/)
})

test('cancellation during CSRF, PATCH or body consumption remains cancellation', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const error = new DOMException('cancelled', 'AbortError')
  for (const stage of ['csrf', 'fetch', 'body']) {
    globalThis.fetch = async (url) => {
      if (url === '/api/auth/csrf' && stage !== 'csrf') return csrf()
      if (stage === 'body') return { ok: true, status: 200, json: async () => { throw error } }
      throw error
    }
    await assert.rejects(renameQuizSet('q', 'Title'), (actual) => actual === error)
  }
})
