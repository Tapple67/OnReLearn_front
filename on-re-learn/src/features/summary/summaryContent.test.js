import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseStudyNote } from './summaryContent.js'

test('labels make clear which notes are PDF excerpts and which are AI-written', () => {
  assert.deepEqual(parseStudyNote('> 쉽게 풀어보면 · 같은 열쇠예요.'), { kind: 'ai', label: '쉽게 풀어보면 · AI 설명', text: '같은 열쇠예요.' })
  assert.deepEqual(parseStudyNote('> 추가 설명 · 원문 (p.1)'), { kind: 'source', label: '추가 설명 · PDF 발췌', text: '원문 (p.1)' })
  assert.deepEqual(parseStudyNote('> 내 메모 · 어려워 (p.1)'), { kind: 'memo', label: '내 메모', text: '어려워 (p.1)' })
  assert.deepEqual(parseStudyNote('> 학습 메모 · 메모'), { kind: 'memo', label: '학습 메모', text: '메모' })
})
test('ordinary quotes and summary lines are not study notes', () => {
  assert.equal(parseStudyNote('> 인용문'), null)
  assert.equal(parseStudyNote('- 쉽게 풀어보면 · 원문 문장'), null)
})
