import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerText, choiceMarks, gradeMark, pointsText, resultCounts, verdictOf } from './resultText.js'

test('채점 표식은 정답과 오답에만 붙고 미확정은 글로 쓴다', () => {
 assert.deepEqual(gradeMark('correct'), { mark: '○', label: '정답' })
 assert.deepEqual(gradeMark('wrong'), { mark: '✕', label: '오답' })
 assert.deepEqual(gradeMark('pending'), { mark: '', label: '채점 미확정' })
})

test('배점은 받은 점수와 함께 쓰고 0점과 미확정을 구분한다', () => {
 assert.equal(pointsText({ earned: 2 }, { points: 2 }), '[2/2점]')
 assert.equal(pointsText({ earned: 0 }, { points: 2 }), '[0/2점]')
 assert.equal(pointsText({ earned: null }, { points: 2 }), '[미확정/2점]')
 assert.equal(pointsText(undefined, { points: 2 }), '[미확정/2점]')
})

test('채점 결과는 정답·오답·미확정으로 나누고 답안이 없으면 오답으로 단정하지 않는다', () => {
 assert.equal(verdictOf({ isCorrect: true }), 'correct')
 assert.equal(verdictOf({ isCorrect: false }), 'wrong')
 assert.equal(verdictOf({ isCorrect: null }), 'pending')
 assert.equal(verdictOf(undefined), 'pending')
})

test('개수는 문항 기준으로 세어 답안 행이 없는 문항도 미확정에 포함한다', () => {
 const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
 const answers = new Map([['a', { isCorrect: true }], ['b', { isCorrect: false }], ['c', { isCorrect: null }]])
 assert.deepEqual(resultCounts(items, answers), { correct: 1, wrong: 1, pending: 2 })
})

test('객관식 보기에 내 답과 정답 위치를 표시하고 잘못된 값은 표시하지 않는다', () => {
 const choices = ['A', 'B']
 assert.deepEqual(choiceMarks(choices, { selectedIndex: 0 }, { correctIndex: 1 }), { mine: 0, correct: 1 })
 assert.deepEqual(choiceMarks(choices, { selectedIndex: 1 }, { correctIndex: 1 }), { mine: 1, correct: 1 })
 assert.deepEqual(choiceMarks(choices, null, null), { mine: null, correct: null })
 assert.deepEqual(choiceMarks(choices, { selectedIndex: null }, { correctIndex: 9 }), { mine: null, correct: null })
})
test('question types use stored keys and preserve zero/false/raw text', () => {
 const mcq = { type: 'mcq', choices: ['first','second'] }
 assert.equal(answerText(mcq, { selectedIndex: 0 }), '① first')
 assert.equal(answerText(mcq, { correctIndex: 1 }, true), '② second')
 assert.equal(answerText({ type: 'tf' }, { value: false }), '✕')
 assert.equal(answerText({ type: 'tf' }, { value: true }), '○')
 assert.equal(answerText({ type: 'tf' }, { correct: false }, true), '✕')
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
