const VALUE_FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

// * 메모를 쓰거나 값을 고르는 중, 브라우저 단축키(Alt+← 등)일 때는 방향키의 원래 동작을 유지한다.
export function pageStepFromKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0
  if (event.defaultPrevented || event.repeat || event.isComposing) return 0
  if (VALUE_FIELDS.has(event.target?.tagName) || event.target?.isContentEditable) return 0
  return event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
}

export function withMemoPage(pages, page, content) {
  const others = pages.filter((value) => value !== page)
  return content.trim() ? [...others, page].sort((a, b) => a - b) : others
}
