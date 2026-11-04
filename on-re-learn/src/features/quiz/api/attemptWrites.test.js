import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { saveAnswer, submitAttempt } from './attemptWrites.js'
const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const item = { id: 'q', type: 'mcq', choices: ['A', 'B'] }
const csrf = () => Response.json({ headerName: 'X-XSRF-TOKEN' })
function mock(body, status = 200) {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : Response.json(body, { status })
}
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('save preserves zero, false, null selections and raw text with CSRF and cancellation', async () => {
  const signal = new AbortController().signal
  for (const [question, response] of [[item, { selectedIndex: 0 }], [item, { selectedIndex: null }],
    [{ ...item, type: 'tf' }, { value: false }], [{ ...item, type: 'tf' }, { value: null }],
    [{ ...item, type: 'short' }, { text: '' }], [{ ...item, type: 'short' }, { text: '  원문\n ' }]]) {
    globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal, signal)
      assert.equal(options.credentials, 'same-origin')
      if (url === '/api/auth/csrf') return csrf()
      assert.equal(url, '/api/attempt/answer')
      assert.equal(options.method, 'POST')
      assert.equal(options.cache, 'no-store')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
      assert.deepEqual(JSON.parse(options.body), { attemptId: 'a', quizItemId: 'q', response })
      return Response.json({ ok: true })
    }
    assert.deepEqual(await saveAnswer('a', question, response, signal), { ok: true })
  }
})

test('save snapshots validated answer before waiting for CSRF', async () => {
  const response = { selectedIndex: 0 }
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  globalThis.fetch = async (url, options) => {
    if (url === '/api/auth/csrf') { response.selectedIndex = 1; return csrf() }
    assert.equal(JSON.parse(options.body).response.selectedIndex, 0)
    return Response.json({ ok: true })
  }
  await saveAnswer('a', item, response)
})

test('invalid IDs and typed answers fail before fetch', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch')
  await assert.rejects(submitAttempt(' '))
  await assert.rejects(saveAnswer('', item, { selectedIndex: 0 }))
  await assert.rejects(saveAnswer('a', null, {}))
  for (const response of [null, [], {}, { selectedIndex: -1 }, { selectedIndex: 2 },
    { selectedIndex: 0.5 }, { selectedIndex: '0' }]) await assert.rejects(saveAnswer('a', item, response))
  await assert.rejects(saveAnswer('a', { ...item, type: 'tf' }, { value: 0 }))
  await assert.rejects(saveAnswer('a', { ...item, type: 'short' }, { text: null }))
})

test('submit validates committed score including zero and empty quiz, sends ID only', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const signal = new AbortController().signal
  for (const [score, maxScore] of [[0,100], [100,100], [33,100], [0,0]]) {
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal, signal)
      if (url === '/api/auth/csrf') return csrf()
      assert.equal(url, '/api/attempt/submit')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
      assert.deepEqual(JSON.parse(options.body), { attemptId: 'a' })
      return Response.json({ ok: true, attemptId: 'a', score, maxScore, answerKey: 'not exposed' })
    }
    assert.deepEqual(await submitAttempt('a', signal), { ok: true, attemptId: 'a', score, maxScore })
  }
  for (const body of [{}, { ok: false }, { ok: true, attemptId: 'other', score: 0, maxScore: 100 },
    { ok: true, attemptId: 'a', score: null, maxScore: 100 },
    { ok: true, attemptId: 'a', score: 101, maxScore: 100 }]) {
    mock(body)
    await assert.rejects(submitAttempt('a'))
  }
})

test('HTTP and malformed responses do not imply saved or submitted success', async () => {
  for (const status of [400,401,403,409,500,503]) {
    mock({ error: 'synthetic failure' }, status)
    for (const run of [() => saveAnswer('a', item, { selectedIndex: 0 }), () => submitAttempt('a')]) {
      await assert.rejects(run(), (error) => error.status === status)
    }
  }
  for (const body of [{}, { ok: 'true' }]) {
    mock(body)
    await assert.rejects(saveAnswer('a', item, { selectedIndex: 0 }))
  }
  globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : new Response('bad JSON')
  await assert.rejects(saveAnswer('a', item, { selectedIndex: 0 }))
  await assert.rejects(submitAttempt('a'))
})

test('CSRF failure stops writes; request/body cancellation remains cancellation', async () => {
  globalThis.document = { cookie: '' }
  globalThis.fetch = async (url) => { assert.equal(url, '/api/auth/csrf'); return csrf() }
  await assert.rejects(saveAnswer('a', item, { selectedIndex: 0 }))
  await assert.rejects(submitAttempt('a'))
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const abort = new DOMException('cancelled', 'AbortError')
  for (const stage of ['csrf', 'fetch', 'body']) {
    globalThis.fetch = async (url) => {
      if (url === '/api/auth/csrf' && stage !== 'csrf') return csrf()
      if (stage === 'body') return { ok: true, status: 200, json: async () => { throw abort } }
      throw abort
    }
    await assert.rejects(saveAnswer('a', item, { selectedIndex: 0 }), (error) => error === abort)
    await assert.rejects(submitAttempt('a'), (error) => error === abort)
  }
})
