import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { startAttempt } from './startAttempt.js'
const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const time = '2026-10-10T00:00:00Z'
const item = { id: 'q1', order: 1, type: 'tf', question: 'Question', choices: null, topic: null, points: 10 }
const started = () => ({
 attemptId: 'a', quizSet: { id: 's', title: null, items: [
 { ...item }, { ...item, id: 'q2', type: 'mcq', choices: ['A','B'] },
 { ...item, id: 'q3', type: 'short' }, { ...item, id: 'q4' }] },
 existingAnswers: [
 { quizItemId: 'q1', response: { value: false }, updatedAt: time },
 { quizItemId: 'q2', response: { selectedIndex: 0 }, updatedAt: time },
 { quizItemId: 'q3', response: { text: '' }, updatedAt: time },
 { quizItemId: 'q4', response: null, updatedAt: time }],
})
function mock(body, status = 200) {
 globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
 globalThis.fetch = async (url) => url === '/api/auth/csrf'
  ? Response.json({ headerName: 'X-XSRF-TOKEN' }) : Response.json(body, { status })
}
afterEach(() => {
 globalThis.fetch = originalFetch
 if (originalDocument === undefined) delete globalThis.document
 else globalThis.document = originalDocument
})
test('start posts CSRF and signal; restores answers and exposes only question fields', async () => {
 const body = started()
 body.quizSet.items[0] = { ...item, answerKey: { value: true }, explanation: 'Hidden' }
 globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
 const signal = new AbortController().signal
 globalThis.fetch = async (url, options) => {
  assert.equal(options.signal, signal)
  assert.equal(options.credentials, 'same-origin')
  if (url === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
  assert.equal(url, '/api/attempt/start')
  assert.equal(options.method, 'POST')
  assert.equal(options.cache, 'no-store')
  assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
  assert.deepEqual(JSON.parse(options.body), { quizSetId: 's' })
  return Response.json(body)
 }
 const result = await startAttempt('s', signal)
 assert.equal(result.status, 'ready')
 assert.deepEqual(result.quizSet.items[0], item)
 assert.deepEqual(result.existingAnswers, body.existingAnswers)
 mock({ ...started(), existingAnswers: [] })
 assert.deepEqual((await startAttempt('s')).existingAnswers, [])
})
test('only a valid completed 409 becomes the result navigation outcome', async () => {
 mock({ code: 'ALREADY_SUBMITTED', attemptId: 'done' }, 409)
 assert.deepEqual(await startAttempt('s'), { status: 'already-submitted', attemptId: 'done' })
 for (const [body, status] of [[{ code: 'ALREADY_SUBMITTED' },409],
  [{ code: 'OTHER', attemptId: 'a' },409], [{ code: 'ALREADY_SUBMITTED', attemptId: 'a' },200]]) {
  mock(body,status)
  await assert.rejects(startAttempt('s'))
 }
})
test('malformed success never becomes an empty quiz or empty saved answers', async () => {
 const invalid = [null, {}, { ...started(), existingAnswers: null }]
 for (const change of [
  (b) => { b.quizSet.id = 'other' },
  (b) => { b.quizSet.items[0].type = 'unknown' },
  (b) => { b.existingAnswers[0].quizItemId = 'other' },
  (b) => { b.existingAnswers[0].response = false },
  (b) => { b.existingAnswers[0].updatedAt = 'bad' },
  (b) => { b.existingAnswers.push(b.existingAnswers[0]) },
 ]) { const b = started(); change(b); invalid.push(b) }
 for (const body of invalid) { mock(body); await assert.rejects(startAttempt('s'), /응답/) }
})
test('input, CSRF, HTTP failures and cancellation propagate without creating attempts', async () => {
 globalThis.fetch = async () => assert.fail('must not fetch')
 for (const value of [null, '', ' ', 1]) await assert.rejects(startAttempt(value))
 for (const status of [400,401,403,409,500,503]) {
  mock({ error: 'synthetic failure' },status)
  await assert.rejects(startAttempt('s'), status === 401 ? /로그인/ : /synthetic failure/)
 }
 globalThis.document = { cookie: '' }
 globalThis.fetch = async (url) => {
  assert.equal(url, '/api/auth/csrf')
  return Response.json({ headerName: 'X-XSRF-TOKEN' })
 }
 await assert.rejects(startAttempt('s'))
 const aborted = new DOMException('cancelled','AbortError')
 globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
 for (const stage of ['csrf','fetch','body']) {
  globalThis.fetch = async (url) => {
   if (url === '/api/auth/csrf' && stage !== 'csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
   if (stage === 'body') return { ok: true, status: 200, json: async () => { throw aborted } }
   throw aborted
  }
  await assert.rejects(startAttempt('s'), (error) => error === aborted)
 }
 globalThis.fetch = async (url) => url === '/api/auth/csrf'
  ? Response.json({ headerName: 'X-XSRF-TOKEN' }) : new Response('invalid JSON')
 await assert.rejects(startAttempt('s'), /응답/)
})
