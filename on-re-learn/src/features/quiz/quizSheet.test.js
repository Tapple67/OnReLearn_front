import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choiceMark, sheetSummary } from './quizSheet.js'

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
