import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeHeading, getSummaryLines, getSummaryOutline, getSummaryTables, getSummaryTopics, headingParts, isDetailLine, isSubPoint, pageOfReference, parseStudyNote, recordHref, revealScrollTop } from './summaryContent.js'

test('핵심 보기는 세부 문장과 원문 추가 설명만 숨긴다', () => {
  assert.equal(isDetailLine('a. 세부 문장 (p.1)'), true)
  assert.equal(isDetailLine('> 추가 설명 · 원문 (p.1)'), true)
})

test('핵심 문장, 제목, 표, 학습자의 메모와 쉬운 설명은 핵심 보기에도 남긴다', () => {
  for (const line of ['1. 핵심 문장 (p.1)', '## 1. 제목', '### 1.1 제목', '- 학습 목표', '| 구분 | A |', '> 내 메모 · 어려워 (p.1)', '> 쉽게 풀어보면 · 설명', 'a'])
    assert.equal(isDetailLine(line), false, line)
})

const TABLE = '### 1.1 비교\n\n1. 문장 (p.1)\n\n| 구분 | MD5 | SHA-256 | 쪽 |\n| 출력 | 128비트 | 256비트 | (p.1) |\n| 블록 | 512비트 | 512비트 | (p.2) |\n\n2. 다음 문장 (p.2)'

test('이어진 표 줄을 시작 줄 번호로 묶는다', () => {
  const lines = getSummaryLines(TABLE)
  const tables = getSummaryTables(lines)
  assert.deepEqual([...tables.keys()], [2])
  assert.deepEqual(tables.get(2), {
    headers: ['구분', 'MD5', 'SHA-256', '쪽'],
    rows: [['출력', '128비트', '256비트', '(p.1)'], ['블록', '512비트', '512비트', '(p.2)']],
    end: 4,
  })
  assert.equal(lines[5].line, '2. 다음 문장 (p.2)')
})

test('칸 수가 다르거나 머리글만 있는 줄은 표로 보지 않는다', () => {
  assert.equal(getSummaryTables(getSummaryLines('| 구분 | A |\n| 출력 | 1 | 2 |')).size, 0)
  assert.equal(getSummaryTables(getSummaryLines('| 구분 | A |')).size, 0)
})

test('표가 없는 예전 요약은 그대로다', () => {
  assert.equal(getSummaryTables(getSummaryLines('- 원문 a|b 발췌 (p.1)')).size, 0)
})

test('현재 항목이 목차 영역에 보이면 스크롤하지 않는다', () => {
  assert.equal(revealScrollTop({ itemTop: 200, itemBottom: 230, viewTop: 100, viewBottom: 500, scrollTop: 40 }), 40)
})

test('현재 항목이 목차 영역 밖이면 앞뒤 항목이 보이게 여유를 두고 스크롤한다', () => {
  assert.equal(revealScrollTop({ itemTop: 480, itemBottom: 510, viewTop: 100, viewBottom: 500, scrollTop: 40 }), 40 + 10 + 48)
  assert.equal(revealScrollTop({ itemTop: 90, itemBottom: 120, viewTop: 100, viewBottom: 500, scrollTop: 300 }), 300 - 10 - 48)
})

test('목차 스크롤은 0 아래로 내려가지 않는다', () => {
  assert.equal(revealScrollTop({ itemTop: 90, itemBottom: 120, viewTop: 100, viewBottom: 500, scrollTop: 20 }), 0)
})

test('절 제목에서 쪽 범위를 분리한다', () => {
  assert.deepEqual(headingParts('1. 해시 함수 · 1–5쪽'), { title: '1. 해시 함수', pages: '1–5쪽' })
  assert.deepEqual(headingParts('2. 전자 서명 · 6쪽'), { title: '2. 전자 서명', pages: '6쪽' })
  assert.deepEqual(headingParts('학습 목표'), { title: '학습 목표', pages: '' })
  assert.deepEqual(headingParts('해시 · 서명 비교'), { title: '해시 · 서명 비교', pages: '' })
})

test('알파벳 표식만 세부 문장으로 묶는다', () => {
  assert.equal(isSubPoint('a.'), true)
  assert.equal(isSubPoint('B)'), true)
  assert.equal(isSubPoint('1.'), false)
  assert.equal(isSubPoint('12)'), false)
})

test('콘텐츠 카드의 주제 목록에 원문에서 확인할 쪽은 넣지 않는다', () => {
  assert.deepEqual(getSummaryTopics('## 1. 해시 함수 · 1–5쪽\n\n## 원문에서 확인할 쪽\n\n(p.2)'), ['1. 해시 함수 · 1–5쪽'])
})

test('콘텐츠 카드의 주제 목록에 학습 목표는 넣지 않는다', () => {
  assert.deepEqual(getSummaryTopics('## 학습 목표\n\n- 목표\n\n## 1. 해시 함수 · 1–5쪽\n\n## 2. 전자 서명 · 6쪽'), ['1. 해시 함수 · 1–5쪽', '2. 전자 서명 · 6쪽'])
})

test('현재 위치는 화면 윗부분을 지난 마지막 제목이고, 맨 끝에서는 마지막 제목이다', () => {
  const headings = [{ id: 'a', top: -300 }, { id: 'b', top: 100 }, { id: 'c', top: 700 }]
  assert.equal(activeHeading(headings, 900, false), 'b')
  assert.equal(activeHeading(headings, 900, true), 'c')
  assert.equal(activeHeading([{ id: 'a', top: 600 }, { id: 'b', top: 800 }], 900, false), 'a')
  assert.equal(activeHeading([], 900, false), null)
})

const CONTENT = `## 1. 해시 함수 · 1–5쪽

### 1.1 정의

1. **해시 함수**는 고정 길이 값을 만든다. (p.1)

  a. 결과를 해시 값이라 부른다. (p.2)

### 1.2 용도

1. 체크섬에 쓴다. (p.3)

## 2. 전자 서명 · 6쪽

- 서명은 원문 발췌 항목이다. (p.6)`

test('목차는 절과 소제목을 본문 줄과 같은 순서의 번호로 만든다', () => {
  const outline = getSummaryOutline(CONTENT)
  assert.deepEqual(outline.map(({ level, title, pages }) => [level, title, pages]), [
    [1, '1. 해시 함수', '1–5쪽'], [2, '1.1 정의', ''], [2, '1.2 용도', ''], [1, '2. 전자 서명', '6쪽'],
  ])
  const lines = getSummaryLines(CONTENT)
  for (const entry of outline) assert.ok(lines[entry.index].line.includes(entry.title))
})
test('제목이 없는 예전 요약은 빈 목차다', () => {
  assert.deepEqual(getSummaryOutline('- 원문 발췌 (p.1)'), [])
})
test('세부 문장은 핵심 문장보다 한 단계 들여쓴다', () => {
  const lines = getSummaryLines(CONTENT)
  const parent = lines.find(({ line }) => line.startsWith('1. **해시'))
  const child = lines.find(({ line }) => line.startsWith('a. '))
  assert.equal(child.depth, parent.depth + 1)
})
test('페이지 표시에서 이동할 쪽을 읽는다', () => {
  assert.equal(pageOfReference('(p.6)'), 6)
  assert.equal(pageOfReference('(p. 12)'), 12)
  assert.equal(pageOfReference('(p.3-5)'), 3)
  assert.equal(pageOfReference('p.7'), 7)
  assert.equal(pageOfReference('[3]'), null)
})
test('기록 화면 주소는 과목을 알 때만 만든다', () => {
  assert.equal(recordHref({ subjectId: 's', materialId: 'm&x' }, 4), '/record?subjectId=s&materialId=m%26x&page=4')
  assert.equal(recordHref({ subjectId: 's', materialId: 'm', gradeId: 'g' }, 4), '/record?subjectId=s&materialId=m&gradeId=g&page=4')
  assert.equal(recordHref({ materialId: 'm' }, 4), null)
  assert.equal(recordHref({ subjectId: 's', materialId: 'm' }, null), null)
})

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
