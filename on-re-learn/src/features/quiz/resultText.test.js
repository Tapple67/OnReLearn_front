import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerText } from './resultText.js'
test('question types use stored keys and preserve zero/false/raw text', () => {
 const mcq = { type: 'mcq', choices: ['first','second'] }
 assert.equal(answerText(mcq, { selectedIndex: 0 }), '1. first')
 assert.equal(answerText(mcq, { correctIndex: 1 }, true), '2. second')
 assert.equal(answerText({ type: 'tf' }, { value: false }), 'X')
 assert.equal(answerText({ type: 'tf' }, { correct: false }, true), 'X')
 assert.equal(answerText({ type: 'short' }, { accepted: ['one','two'] }, true), 'one / two')
 assert.equal(answerText({ type: 'short' }, { text: '  raw\n ' }), '  raw\n ')
})
test('missing answers and missing keys have distinct labels', () => {
 for (const type of ['mcq','tf','short']) {
  assert.equal(answerText({ type }, null), '미응답')
  assert.equal(answerText({ type }, null, true), '정답 정보 없음')
 }
 assert.equal(answerText({ type: 'short' }, { text: '' }), '미응답')
 assert.equal(answerText({ type: 'mcq', choices: ['A'] }, { selectedIndex: 2 }), '미응답')
})
