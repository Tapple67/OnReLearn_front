import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageStepFromKey, withMemoPage } from './recordPages.js'

const key = (name, extra = {}) => ({ key: name, target: { tagName: 'BODY' }, ...extra })

test('왼쪽·오른쪽 방향키만 이전·다음 페이지로 이동한다', () => {
  assert.equal(pageStepFromKey(key('ArrowLeft')), -1)
  assert.equal(pageStepFromKey(key('ArrowRight')), 1)
  for (const name of ['ArrowUp', 'ArrowDown', 'PageDown', 'a']) assert.equal(pageStepFromKey(key(name)), 0)
})

test('글을 쓰거나 값을 고르는 중에는 방향키가 원래 동작을 유지한다', () => {
  for (const tagName of ['TEXTAREA', 'INPUT', 'SELECT']) {
    assert.equal(pageStepFromKey(key('ArrowRight', { target: { tagName } })), 0)
  }
  assert.equal(pageStepFromKey(key('ArrowRight', { target: { tagName: 'DIV', isContentEditable: true } })), 0)
})

test('버튼에 포커스가 있어도 페이지를 넘긴다', () => {
  assert.equal(pageStepFromKey(key('ArrowRight', { target: { tagName: 'BUTTON' } })), 1)
})

test('브라우저 단축키와 이미 처리된 입력, 길게 누름은 가로채지 않는다', () => {
  for (const extra of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true },
    { defaultPrevented: true }, { repeat: true }, { isComposing: true }]) {
    assert.equal(pageStepFromKey(key('ArrowLeft', extra)), 0)
  }
})

test('메모를 저장하면 표시를 켜고 내용을 지우면 끈다', () => {
  assert.deepEqual(withMemoPage([3, 9], 4, '메모'), [3, 4, 9])
  assert.deepEqual(withMemoPage([3, 4, 9], 4, '수정'), [3, 4, 9])
  assert.deepEqual(withMemoPage([3, 4, 9], 4, ' \n '), [3, 9])
  assert.deepEqual(withMemoPage([3, 9], 4, ''), [3, 9])
})
