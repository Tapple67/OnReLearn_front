import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readGenerationStream } from './generationStream.js'

test('handles split UTF8 and frame boundaries and returns only completed result', async () => {
  const bytes = new TextEncoder().encode('data: {"type":"delta","value":"요약"}\n\ndata: {"type":"done","value":{"ok":true}}\n\n')
  const events = []
  const stream = new ReadableStream({ start(controller) { for (const byte of bytes) controller.enqueue(new Uint8Array([byte])); controller.close() } })
  assert.deepEqual(await readGenerationStream(new Response(stream), e => events.push(e)), { ok: true })
  assert.equal(events[0].value, '요약')
})
test('partial response and server failures are not successful generation', async () => {
  await assert.rejects(readGenerationStream(new Response('data: {"type":"delta","value":"partial"}\n\n'), () => {}), /중단/)
  await assert.rejects(readGenerationStream(new Response('data: {"type":"error","message":"실패"}\n\n'), () => {}), { message: '실패' })
})
test('server failure message names the failed stage and diagnostic code', async () => {
  const frame = 'data: {"type":"error","status":502,"stage":"grounding","code":"QUIZ_GROUNDING","message":"실패"}\n\n'
  await assert.rejects(readGenerationStream(new Response(frame), () => {}), { message: '실패 (grounding · QUIZ_GROUNDING)' })
})
