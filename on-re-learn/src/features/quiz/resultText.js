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
