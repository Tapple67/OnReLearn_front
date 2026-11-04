import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getSummary, generateSummary } from './summaries.js'
const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const summary = { summaryId: 's', sourceHash: 'hash', content: '# Summary', adaptive: '# Summary', reused: true }
afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})
test('read passes location and cancellation, distinguishes null from invalid data', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url, 'https://test.invalid').searchParams.get('materialId'), 'a&b')
    assert.equal(options.signal, signal)
    assert.equal(options.cache, 'no-store')
    assert.equal(options.credentials, 'same-origin')
    return Response.json({ summary })
  }
  assert.deepEqual(await getSummary('a&b', signal), summary)
  globalThis.fetch = async () => Response.json({ summary: null })
  assert.equal(await getSummary('a'), null)
  for (const body of [{}, { summary: {} }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getSummary('a'))
  }
})
test('generation sends CSRF and validates successful response', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  globalThis.fetch = async (url, options) => {
    if (url === '/api/auth/csrf') return Response.json({ headerName: 'X-XSRF-TOKEN' })
    assert.equal(options.method, 'POST')
    assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic')
    assert.deepEqual(JSON.parse(options.body), { materialId: 'a' })
    return Response.json({ ok: true, ...summary })
  }
  assert.equal((await generateSummary('a')).reused, true)
})
test('HTTP errors, cancellation and invalid identifiers do not become empty summaries', async () => {
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic' }
  for (const status of [401, 403, 409, 502, 503, 504]) {
    globalThis.fetch = async (url) => url === '/api/auth/csrf'
      ? Response.json({ headerName: 'X-XSRF-TOKEN' }) : Response.json({ error: 'synthetic failure' }, { status })
    await assert.rejects(getSummary('a'))
    await assert.rejects(generateSummary('a'))
  }
  globalThis.fetch = async () => assert.fail('must not fetch')
  await assert.rejects(getSummary(' '))
  await assert.rejects(generateSummary(null))
  const error = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw error }
  await assert.rejects(getSummary('a'), (actual) => actual === error)
})
