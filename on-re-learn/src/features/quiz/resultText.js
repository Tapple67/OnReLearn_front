// ! 채점되지 않았거나 답안 행이 없는 문항을 오답으로 단정하지 않는다.
export function verdictOf(answer) {
  return answer?.isCorrect === true ? 'correct' : answer?.isCorrect === false ? 'wrong' : 'pending'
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
      ? `${index + 1}. ${item.choices[index]}` : missing
  }
  if (item.type === 'tf') {
    const choice = correct ? value.correct : value.value
    return typeof choice === 'boolean' ? (choice ? 'O' : 'X') : missing
  }
  if (correct) return Array.isArray(value.accepted) && value.accepted.every((v) => typeof v === 'string')
    && value.accepted.length ? value.accepted.join(' / ') : missing
  return typeof value.text === 'string' && value.text.length ? value.text : missing
}
