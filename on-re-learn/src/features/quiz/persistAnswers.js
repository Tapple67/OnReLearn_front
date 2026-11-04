import { saveAnswer } from './api/attemptWrites.js'

// ! Save in order and stop on the first failure; submission must await this operation.
export async function persistAnswers(attemptId, items, responses, saved, onSaved, signal, save = saveAnswer) {
 for (const item of items) {
  const response = responses.get(item.id)
  if (JSON.stringify(response) === JSON.stringify(saved.get(item.id))) continue
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
  await save(attemptId, item, response, signal)
  onSaved(item.id, response)
 }
}
