import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { deleteQuizSet, getQuizSets, generateQuizSet } from './quizSets.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const time = '2026-10-10T09:00:00Z'
const attempt = { id: 'a', status: 'GRADED', score: 0, maxScore: 100, startedAt: time, submittedAt: time }
const set = { id: 'q', title: null, createdAt: time, itemCount: 10, latestAttempt: attempt }
const created = { ok: true, quizSetId: 'q', createdAt: time, summaryId: 's', sourceHash: 'hash' }
const csrf = () => Response.json({ headerName: 'X-XSRF-TOKEN' })

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})

test('deletion sends only the selected ID with CSRF and rejects invalid responses', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic%20token' }
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    if (url === '/api/auth/csrf') return csrf()
    assert.equal(url, '/api/quiz/quiz-sets')
    assert.equal(options.method, 'DELETE')
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic token')
    assert.deepEqual(JSON.parse(options.body), { quizSetId: 'selected' })
    return Response.json({ ok: true })
  }
  await deleteQuizSet(' selected ', signal)
  globalThis.fetch = async () => assert.fail('invalid ID must not fetch')
  await assert.rejects(deleteQuizSet(' '))
  globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : Response.json({ ok: false })
  await assert.rejects(deleteQuizSet('selected'), /삭제 응답/)
})

test('list encodes material, forwards cancellation and preserves zero and explicit null', async () => {
  const signal = new AbortController().signal
  const rows = [set, { ...set, id: 'new', latestAttempt: null },
    { ...set, id: 'pending', latestAttempt: { ...attempt, status: 'IN_PROGRESS', score: null, maxScore: null, submittedAt: null } }]
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url, 'https://test.invalid').searchParams.get('materialId'), 'a&b')
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    return Response.json({ quizSets: rows })
  }
  assert.deepEqual(await getQuizSets('a&b', signal), rows)
  globalThis.fetch = async () => Response.json({ quizSets: [] })
  assert.deepEqual(await getQuizSets('m'), [])
  for (const body of [{}, { quizSets: null }, { quizSets: [{}] },
    { quizSets: [{ ...set, latestAttempt: undefined }] },
    { quizSets: [{ ...set, itemCount: -1 }] },
    { quizSets: [{ ...set, latestAttempt: { ...attempt, score: '0' } }] }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getQuizSets('m'), /목록 응답/)
  }
})

test('generation forwards CSRF and signal, supports default and custom counts', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic%20token' }
  const signal = new AbortController().signal
  for (const spec of [undefined, { mcqCount: 0, tfCount: 1, shortCount: 0 }]) {
    const calls = []
    globalThis.fetch = async (url, options) => {
      calls.push(url)
      assert.equal(options.signal, signal)
      assert.equal(options.credentials, 'same-origin')
      if (url === '/api/auth/csrf') return csrf()
      assert.equal(options.method, 'POST')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic token')
      assert.deepEqual(JSON.parse(options.body), spec ? { materialId: 'm', spec } : { materialId: 'm' })
      return Response.json(created)
    }
    assert.deepEqual(await generateQuizSet('m', { spec, signal }), created)
    assert.deepEqual(calls, ['/api/auth/csrf', '/api/quiz/quiz-sets'])
  }
  for (const body of [{}, { ...created, ok: false }, { ...created, summaryId: null }, { ...created, createdAt: 'invalid' }]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : Response.json(body)
    await assert.rejects(generateQuizSet('m'), /生成|생성 응답/)
  }
})

test('invalid input or CSRF failure prevents generation', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch')
  await assert.rejects(getQuizSets(' '))
  await assert.rejects(generateQuizSet(null))
  for (const spec of [null, {}, { mcqCount: '1', tfCount: 0, shortCount: 0 },
    { mcqCount: 0, tfCount: 0, shortCount: 0 }, { mcqCount: 1.5, tfCount: 0, shortCount: 0 },
    { mcqCount: -1, tfCount: 1, shortCount: 1 }, { mcqCount: 2147483647, tfCount: 1, shortCount: 0 }]) {
    await assert.rejects(generateQuizSet('m', { spec }))
  }
  globalThis.document = { cookie: '' }
  globalThis.fetch = async (url) => {
    assert.equal(url, '/api/auth/csrf')
    return csrf()
  }
  await assert.rejects(generateQuizSet('m'))
})

test('HTTP failures and aborted fetch or response consumption remain errors', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const status of [400, 401, 403, 404, 409, 500, 502, 503, 504]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf()
      : Response.json({ error: 'synthetic failure' }, { status })
    await assert.rejects(getQuizSets('m'), status === 401 ? /로그인/ : /synthetic failure/)
    await assert.rejects(generateQuizSet('m'), status === 401 ? /로그인/ : /synthetic failure/)
    await assert.rejects(generateQuizSet('m', { purpose: 'WRONG_REVIEW', sourceAttemptId: 'a' }),
      status === 401 ? /로그인/ : /synthetic failure/)
  }
  const error = new DOMException('cancelled', 'AbortError')
  for (const stage of ['csrf', 'fetch', 'body']) {
    globalThis.fetch = async (url) => {
      if (url === '/api/auth/csrf' && stage !== 'csrf') return csrf()
      if (stage === 'body') return { ok: true, status: 200, json: async () => { throw error } }
      throw error
    }
    await assert.rejects(getQuizSets('m'), (actual) => actual === error)
    await assert.rejects(generateQuizSet('m'), (actual) => actual === error)
    await assert.rejects(generateQuizSet('m', { purpose: 'WEAK_TOPIC', sourceTopics: ['A'] }),
      (actual) => actual === error)
  }
  globalThis.fetch = async (url) => url === '/api/auth/csrf' ? csrf() : new Response('invalid JSON')
  await assert.rejects(getQuizSets('m'), /목록 응답/)
  await assert.rejects(generateQuizSet('m'), /생성 응답/)
})


test('review requests retain purpose and source, normalize topics and omit default spec', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const signal = new AbortController().signal
  const cases = [
    [{ purpose: 'WRONG_REVIEW', sourceAttemptId: ' a ', sourceTopics: ['ignored'] },
      { materialId: 'm', purpose: 'WRONG_REVIEW', sourceAttemptId: 'a' }],
    [{ purpose: 'WEAK_TOPIC', sourceTopics: [null, 3, ' ', ' A ', 'A', 'a', ...Array.from({ length: 9 }, (_, i) => `t${i}`)] },
      { materialId: 'm', purpose: 'WEAK_TOPIC', sourceTopics: ['A', 'a', 't0', 't1', 't2', 't3', 't4', 't5'] }],
  ]
  for (const [input, expected] of cases) {
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal, signal)
      if (url === '/api/auth/csrf') return csrf()
      assert.equal(options.method, 'POST')
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.cache, 'no-store')
      assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
      assert.deepEqual(JSON.parse(options.body), expected)
      return Response.json(created)
    }
    assert.deepEqual(await generateQuizSet('m', { ...input, signal }), created)
  }
})

test('invalid review inputs never request CSRF or generate', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch')
  for (const input of [
    { purpose: 'wrong_review' }, { purpose: 1 },
    { purpose: 'WRONG_REVIEW' }, { purpose: 'WRONG_REVIEW', sourceAttemptId: ' ' },
    { purpose: 'WRONG_REVIEW', sourceAttemptId: 1 },
    { purpose: 'WEAK_TOPIC' }, { purpose: 'WEAK_TOPIC', sourceTopics: 'A' },
    { purpose: 'WEAK_TOPIC', sourceTopics: [null, ' ', 1] },
    { purpose: 'WEAK_TOPIC', sourceTopics: ['A'], sourceAttemptId: 'a' },
    { sourceAttemptId: 'a' }, { sourceTopics: ['A'] },
  ]) await assert.rejects(generateQuizSet('m', input))
})

test('review input snapshot survives mutation while CSRF is pending', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  const spec = { mcqCount: 0, tfCount: 2, shortCount: 1 }
  const sourceTopics = [' A ']
  let release
  globalThis.fetch = async (url, options) => {
    if (url === '/api/auth/csrf') return new Promise((resolve) => { release = () => resolve(csrf()) })
    assert.deepEqual(JSON.parse(options.body), { materialId: 'm', purpose: 'WEAK_TOPIC',
      sourceTopics: ['A'], spec: { mcqCount: 0, tfCount: 2, shortCount: 1 } })
    return Response.json(created)
  }
  const pending = generateQuizSet('m', { purpose: 'WEAK_TOPIC', sourceTopics, spec })
  spec.tfCount = 99
  sourceTopics.push('B')
  release()
  assert.deepEqual(await pending, created)
})
