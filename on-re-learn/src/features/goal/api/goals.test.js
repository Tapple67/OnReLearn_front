import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getGoal, saveGoal } from './goals.js'

const originalFetch = globalThis.fetch
const originalDocument = globalThis.document
const goal = { dailyQuizGoal: 0, weeklyQuizGoal: 70, dailyMaterialGoal: 3, weeklyMaterialGoal: 15 }
afterEach(() => { globalThis.fetch = originalFetch; globalThis.document = originalDocument })

test('GET uses authenticated no-store and preserves zero goals', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/goals')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.signal, signal)
    return Response.json({ goal })
  }
  assert.deepEqual(await getGoal(signal), goal)
})

test('PUT snapshots fields before CSRF and sends the token', async () => {
  const input = { ...goal, unexpected: 'ignored' }
  globalThis.document = { cookie: 'XSRF-TOKEN=synthetic-token' }
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    if (url === '/api/auth/csrf') {
      input.dailyQuizGoal = 99
      return Response.json({ headerName: 'X-XSRF-TOKEN' })
    }
    assert.equal(url, '/api/goals')
    assert.equal(options.method, 'PUT')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.signal, signal)
    assert.equal(options.headers['X-XSRF-TOKEN'], 'synthetic-token')
    assert.deepEqual(JSON.parse(options.body), goal)
    return Response.json({ goal })
  }
  assert.deepEqual(await saveGoal(input, signal), goal)
})

test('rejects invalid input and malformed successful responses', async () => {
  globalThis.fetch = async () => assert.fail('invalid input must not fetch')
  for (const value of [null, {}, { ...goal, dailyQuizGoal: -1 },
    { ...goal, weeklyQuizGoal: 1.5 }, { ...goal, dailyMaterialGoal: '3' },
    { ...goal, weeklyMaterialGoal: 2147483648 }]) await assert.rejects(saveGoal(value))
  for (const body of [{}, { goal: null }, { goal: { ...goal, dailyQuizGoal: '0' } }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getGoal(), /응답/)
  }
})

test('keeps HTTP errors and cancellation distinct from an empty goal', async () => {
  for (const status of [401, 403, 500]) {
    globalThis.fetch = async () => Response.json({ error: 'synthetic' }, { status })
    await assert.rejects(getGoal(), (error) => error.status === status)
  }
  const abort = new DOMException('cancelled', 'AbortError')
  globalThis.fetch = async () => { throw abort }
  await assert.rejects(getGoal(), (error) => error === abort)
  globalThis.fetch = async () => ({ ok: true, json: async () => { throw abort } })
  await assert.rejects(getGoal(), (error) => error === abort)
})
