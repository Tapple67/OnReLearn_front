import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answerStatus, choiceMark, isAnswered, isQuizFinished, quizCloseTarget, sheetSummary } from './quizSheet.js'

test('제출했거나 채점된 풀이만 완료한 퀴즈다', () => {
  assert.equal(isQuizFinished({ status: 'SUBMITTED' }), true)
  assert.equal(isQuizFinished({ status: 'GRADED' }), true)
  assert.equal(isQuizFinished({ status: 'IN_PROGRESS' }), false)
  assert.equal(isQuizFinished(null), false)
})

test('퀴즈 닫기는 이전 화면으로 돌아가고 돌아갈 곳이 없으면 홈으로 간다', () => {
  assert.equal(quizCloseTarget(3), -1)
  assert.equal(quizCloseTarget(2), -1)
  assert.equal(quizCloseTarget(1), '/home')
})

test('고른 값이 있어야 답한 것이다', () => {
  assert.equal(isAnswered({ type: 'mcq' }, { selectedIndex: 0 }), true)
  assert.equal(isAnswered({ type: 'mcq' }, { selectedIndex: null }), false)
  assert.equal(isAnswered({ type: 'tf' }, { value: false }), true)
  assert.equal(isAnswered({ type: 'tf' }, { value: null }), false)
  assert.equal(isAnswered({ type: 'short' }, { text: '세마포어' }), true)
})

test('공백만 적은 단답과 비정상 저장값은 답하지 않은 것이다', () => {
  assert.equal(isAnswered({ type: 'short' }, { text: '   ' }), false)
  assert.equal(isAnswered({ type: 'short' }, { text: 3 }), false)
  assert.equal(isAnswered({ type: 'mcq' }, {}), false)
  assert.equal(isAnswered({ type: 'mcq' }, undefined), false)
})

test('현황은 답한 수와 안 답한 문항 번호를 낸다', () => {
  const items = [{ id: 'a', type: 'mcq' }, { id: 'b', type: 'tf' }, { id: 'c', type: 'short' }]
  const responses = new Map([['a', { selectedIndex: 1 }], ['b', { value: null }], ['c', { text: '' }]])
  assert.deepEqual(answerStatus(items, responses), { answered: 1, total: 3, unanswered: [2, 3] })
})

test('보기 번호는 시험지 표식으로 쓴다', () => {
  assert.equal(choiceMark(0), '①')
  assert.equal(choiceMark(3), '④')
  assert.equal(choiceMark(19), '⑳')
})

test('표식이 없는 번호는 숫자로 쓴다', () => {
  assert.equal(choiceMark(20), '21.')
})

test('머리말은 문항 구성과 총점을 요약한다', () => {
  const items = [{ type: 'mcq', points: 2 }, { type: 'mcq', points: 2 }, { type: 'tf', points: 1 }, { type: 'short', points: 3 }]
  assert.deepEqual(sheetSummary(items), { count: 4, composition: '객관식 2, OX 1, 단답형 1', points: 8 })
})

test('없는 유형은 구성에서 뺀다', () => {
  assert.equal(sheetSummary([{ type: 'tf', points: 1 }]).composition, 'OX 1')
  assert.deepEqual(sheetSummary([]), { count: 0, composition: '', points: 0 })
})
