const CHOICE_MARKS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
const TYPE_NAMES = { mcq: '객관식', tf: 'OX', short: '단답형' }

export function choiceMark(index) {
  return CHOICE_MARKS[index] ?? `${index + 1}.`
}

export function isAnswered(item, response) {
  if (item.type === 'mcq') return Number.isInteger(response?.selectedIndex)
  if (item.type === 'tf') return typeof response?.value === 'boolean'
  return typeof response?.text === 'string' && response.text.trim() !== ''
}

export function answerStatus(items, responses) {
  const unanswered = items.flatMap((item, index) => isAnswered(item, responses.get(item.id)) ? [] : [index + 1])
  return { answered: items.length - unanswered.length, total: items.length, unanswered }
}

export function sheetSummary(items) {
  const composition = Object.entries(TYPE_NAMES)
    .map(([type, name]) => [name, items.filter((item) => item.type === type).length])
    .filter(([, count]) => count > 0)
    .map(([name, count]) => `${name} ${count}`)
    .join(', ')
  return { count: items.length, composition, points: items.reduce((total, item) => total + item.points, 0) }
}
