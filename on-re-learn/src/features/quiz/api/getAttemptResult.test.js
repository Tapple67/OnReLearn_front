import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getAttemptResult } from './getAttemptResult.js'
const originalFetch = globalThis.fetch
const time = '2026-10-10T00:00:00Z'
const result = () => ({
 id: 'a&b', status: 'GRADED', score: 0, maxScore: 100, startedAt: time, submittedAt: time, gradedAt: time,
 quizSet: { id: 's', title: null, materialId: 'm', items: [
 { id: 'q', order: 1, type: 'tf', question: 'Question', choices: null, points: 10, topic: null,
 explanation: 'Explanation', answerKey: { value: true } },
 { id: 'q2', order: 2, type: 'short', question: 'Short', choices: null, points: 10, topic: '',
 explanation: null, answerKey: { text: 'answer', keywords: ['word'] } }] },
 answers: [{ quizItemId: 'q', response: { value: false }, isCorrect: false, earned: 0, feedback: null },
 { quizItemId: 'q2', response: { text: '' }, isCorrect: null, earned: null, feedback: '' }],
})
afterEach(() => { globalThis.fetch = originalFetch })
test('GET encodes ID without CSRF and preserves zero, false, empty text, keys and explanations', async () => {
 const attempt = result()
 const signal = new AbortController().signal
 globalThis.fetch = async (url, options) => {
  assert.equal(new URL(url, 'https://test.invalid').pathname, '/api/attempt/result')
  assert.equal(new URL(url, 'https://test.invalid').searchParams.get('attemptId'), 'a&b')
  assert.equal(options.signal, signal)
  assert.equal(options.cache, 'no-store')
  assert.equal(options.credentials, 'same-origin')
  assert.deepEqual(options.headers, { Accept: 'application/json' })
  return Response.json({ attempt })
 }
 assert.deepEqual(await getAttemptResult('a&b', signal), attempt)
})
test('SUBMITTED nullable fields and empty collections remain distinct from missing fields', async () => {
 const attempt = result()
 Object.assign(attempt, { status: 'SUBMITTED', score: null, maxScore: null, submittedAt: null, gradedAt: null })
 attempt.answers[0].response = null
 attempt.quizSet.items[0].answerKey = null
 globalThis.fetch = async () => Response.json({ attempt })
 assert.deepEqual(await getAttemptResult('a&b'), attempt)
 attempt.quizSet.items = []
 attempt.answers = []
 assert.deepEqual(await getAttemptResult('a&b'), attempt)
})
test('rejects unfinished, mismatched and malformed results without treating them as absent', async () => {
 for (const change of [
  (a) => { a.status = 'IN_PROGRESS' }, (a) => { a.id = 'other' },
  (a) => { delete a.score }, (a) => { a.score = '0' },
  (a) => { a.answers = null }, (a) => { a.quizSet.items = null },
  (a) => { a.answers[0].quizItemId = 'other' },
  (a) => { a.answers.push(a.answers[0]) }, (a) => { a.quizSet.items.push(a.quizSet.items[0]) },
  (a) => { delete a.quizSet.items[0].answerKey },
  (a) => { a.answers[0].isCorrect = 0 },
  (a) => { a.gradedAt = 'bad' },
 ]) {
  const attempt = result(); change(attempt)
  globalThis.fetch = async () => Response.json({ attempt })
  await assert.rejects(getAttemptResult('a&b'), /응답/)
 }
 for (const body of [{}, { attempt: null }]) {
  globalThis.fetch = async () => Response.json(body)
  await assert.rejects(getAttemptResult('a&b'), /응답/)
 }
})
test('input, permissions, server failures, invalid JSON and cancellation propagate', async () => {
 globalThis.fetch = async () => assert.fail('must not fetch')
 for (const id of [null, '', ' ', 5]) await assert.rejects(getAttemptResult(id))
 for (const status of [400,401,403,404,500,503]) {
  globalThis.fetch = async () => Response.json({ error: 'synthetic failure' }, { status })
  await assert.rejects(getAttemptResult('a&b'), (error) => error.status === status)
 }
 globalThis.fetch = async () => new Response('invalid JSON')
 await assert.rejects(getAttemptResult('a&b'), /응답/)
 const abort = new DOMException('cancelled','AbortError')
 globalThis.fetch = async () => { throw abort }
 await assert.rejects(getAttemptResult('a&b'), (error) => error === abort)
 globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw abort } })
 await assert.rejects(getAttemptResult('a&b'), (error) => error === abort)
})
