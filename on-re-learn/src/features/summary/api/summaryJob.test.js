import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getSummaryJob } from './summaries.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

test('작업 상태 조회는 자료와 취소 신호를 전달한다', async () => {
  const signal = new AbortController().signal
  globalThis.fetch = async (url, options) => {
    const request = new URL(url, 'https://test.invalid')
    assert.equal(request.pathname, '/api/summary/summaries/job')
    assert.equal(request.searchParams.get('materialId'), 'a&b')
    assert.equal(options.signal, signal)
    assert.equal(options.cache, 'no-store')
    return Response.json({ status: 'running', draft: '글' })
  }
  assert.deepEqual(await getSummaryJob('a&b', signal), { status: 'running', draft: '글' })
})

test('잘못된 상태는 진행 없음으로 바꾸지 않고 오류로 처리한다', async () => {
  for (const body of [{}, { status: 'unknown', draft: '' }, { status: 'running' }]) {
    globalThis.fetch = async () => Response.json(body)
    await assert.rejects(getSummaryJob('m'), /응답/)
  }
  await assert.rejects(getSummaryJob(' '), /자료/)
})
