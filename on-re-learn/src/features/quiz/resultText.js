import { choiceMark } from './quizSheet.js'

// ! 채점되지 않았거나 답안 행이 없는 문항을 오답으로 단정하지 않는다.
export function verdictOf(answer) {
  return answer?.isCorrect === true ? 'correct' : answer?.isCorrect === false ? 'wrong' : 'pending'
}

const GRADE_MARKS = { correct: { mark: '○', label: '정답' }, wrong: { mark: '✕', label: '오답' }, pending: { mark: '', label: '채점 미확정' } }

export function gradeMark(verdict) {
  return GRADE_MARKS[verdict]
}

export function pointsText(answer, item) {
  return `[${answer?.earned ?? '미확정'}/${item.points}점]`
}

export function resultCounts(items, answers) {
  const counts = { correct: 0, wrong: 0, pending: 0 }
  for (const item of items) counts[verdictOf(answers.get(item.id))] += 1
  return counts
}

export function choiceMarks(choices, response, answerKey) {
  const position = (index) => (Number.isInteger(index) && typeof choices?.[index] === 'string' ? index : null)
  return { mine: position(response?.selectedIndex), correct: position(answerKey?.correctIndex) }
}

export function answerText(item, value, correct = false) {
  const missing = correct ? '정답 정보 없음' : '미응답'
  if (!value) return missing
  if (item.type === 'mcq') {
    const index = correct ? value.correctIndex : value.selectedIndex
    return Number.isInteger(index) && index >= 0 && typeof item.choices?.[index] === 'string'
      ? `${choiceMark(index)} ${item.choices[index]}` : missing
  }
  if (item.type === 'tf') {
    const choice = correct ? value.correct : value.value
    return typeof choice === 'boolean' ? (choice ? '○' : '✕') : missing
  }
  if (correct) return Array.isArray(value.accepted) && value.accepted.every((v) => typeof v === 'string')
    && value.accepted.length ? value.accepted.join(' / ') : missing
  return typeof value.text === 'string' && value.text.length ? value.text : missing
}
