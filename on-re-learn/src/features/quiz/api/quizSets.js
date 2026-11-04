import { readGenerationStream } from '../../../shared/api/generationStream.js'
import { getCsrfToken } from '../../auth/api/csrfToken.js'

const nonempty = (value) => typeof value === 'string' && value.trim().length > 0
const count = (value) => Number.isSafeInteger(value) && value >= 0
const nullableCount = (value) => value === null || count(value)
const timestamp = (value) => nonempty(value) && Number.isFinite(Date.parse(value))

function validateId(materialId) {
  if (!nonempty(materialId)) throw new Error('자료를 선택해 주세요.')
}

function validAttempt(value) {
  return value === null || (nonempty(value?.id)
    && ['IN_PROGRESS', 'SUBMITTED', 'GRADED'].includes(value.status)
    && nullableCount(value.score) && nullableCount(value.maxScore)
    && timestamp(value.startedAt)
    && (value.submittedAt === null || timestamp(value.submittedAt)))
}

async function read(response) {
  let body
  try { body = await response.json() } catch (error) {
    // ! Cancellation during body consumption must remain cancellation.
    if (error?.name === 'AbortError') throw error
  }
  if (response.status === 401) throw new Error('로그인이 필요합니다.')
  if (!response.ok) throw new Error(typeof body?.error === 'string'
    ? body.error : '퀴즈를 처리하지 못했습니다. 다시 시도해 주세요.')
  return body
}

export async function getQuizSets(materialId, signal) {
  validateId(materialId)
  const body = await read(await fetch(`/api/quiz/quiz-sets?${new URLSearchParams({ materialId })}`, {
    credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' },
  }))
  // ! Only a valid array represents a loaded list; missing data is not an empty list.
  if (!Array.isArray(body?.quizSets) || !body.quizSets.every((set) =>
    nonempty(set?.id) && (set.title === null || typeof set.title === 'string')
    && timestamp(set.createdAt) && count(set.itemCount) && validAttempt(set.latestAttempt))) {
    throw new Error('퀴즈 목록 응답이 올바르지 않습니다.')
  }
  return body.quizSets
}

export async function generateQuizSet(materialId, { spec, signal, purpose, sourceAttemptId, sourceTopics, onEvent } = {}) {
  validateId(materialId)
  if (spec !== undefined) {
    const counts = [spec?.mcqCount, spec?.tfCount, spec?.shortCount]
    const total = counts.reduce((sum, value) => sum + value, 0)
    if (!counts.every(count) || total < 1 || total > 2147483647) {
      throw new Error('문항 수는 0 이상의 정수이며 합계는 1 이상이어야 합니다.')
    }
  }
  const mode = purpose ?? 'GENERAL'
  if (!['GENERAL', 'WRONG_REVIEW', 'WEAK_TOPIC'].includes(mode)) {
    throw new Error('퀴즈 생성 목적이 올바르지 않습니다.')
  }
  if ((sourceAttemptId != null && typeof sourceAttemptId !== 'string')
    || (sourceTopics != null && !Array.isArray(sourceTopics))) {
    throw new Error('복습 원본 또는 주제가 올바르지 않습니다.')
  }
  const attemptId = sourceAttemptId?.trim()
  if (mode === 'GENERAL' && (attemptId || sourceTopics?.length)) {
    throw new Error('일반 퀴즈에는 복습 원본과 주제를 지정할 수 없습니다.')
  }
  if (mode === 'WRONG_REVIEW' && !attemptId) throw new Error('복습할 풀이를 선택해 주세요.')
  if (mode === 'WEAK_TOPIC' && attemptId) throw new Error('취약 주제 복습에는 원본 풀이를 지정할 수 없습니다.')
  const topics = [...new Set((sourceTopics ?? []).filter((topic) => typeof topic === 'string')
    .map((topic) => topic.trim()).filter(Boolean))].slice(0, 8)
  if (mode === 'WEAK_TOPIC' && !topics.length) throw new Error('복습할 주제를 선택해 주세요.')
  // * Freeze inputs before CSRF awaits; omitted spec uses the server's purpose-specific defaults.
  // ! Wrong-review topics come from the owned source attempt on the server.
  const payload = JSON.stringify({ materialId,
    ...(purpose == null ? {} : { purpose: mode }),
    ...(mode === 'WRONG_REVIEW' ? { sourceAttemptId: attemptId } : {}),
    ...(mode === 'WEAK_TOPIC' ? { sourceTopics: topics } : {}),
    ...(spec === undefined ? {} : {
      spec: { mcqCount: spec.mcqCount, tfCount: spec.tfCount, shortCount: spec.shortCount },
    }),
  })
  const csrf = await getCsrfToken(signal)
  const body = await (onEvent ? (response) => readGenerationStream(response, onEvent) : read)(await fetch(onEvent ? '/api/quiz/quiz-sets/stream' : '/api/quiz/quiz-sets', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: payload,
  }))
  if (body?.ok !== true || !nonempty(body.quizSetId) || !timestamp(body.createdAt)
    || !nonempty(body.summaryId) || !nonempty(body.sourceHash)) {
    throw new Error('퀴즈 생성 응답이 올바르지 않습니다.')
  }
  return body
}

export async function renameQuizSet(quizSetId, title, signal) {
  if (!nonempty(quizSetId)) throw new Error('퀴즈를 선택해 주세요.')
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
    throw new Error('퀴즈 제목은 1~100자여야 합니다.')
  }
  // * Capture the normalized request before awaiting CSRF; match the server title contract.
  const id = quizSetId.trim()
  const payload = JSON.stringify({ quizSetId: id, title: title.trim() })
  const csrf = await getCsrfToken(signal)
  const body = await read(await fetch('/api/quiz/quiz-sets', {
    method: 'PATCH', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: payload,
  }))
  const set = body?.quizSet
  if (body?.ok !== true || set?.id !== id || !nonempty(set.title)
    || set.title.length > 100 || !timestamp(set.createdAt)) {
    throw new Error('퀴즈 제목 수정 응답이 올바르지 않습니다.')
  }
  return set
}

export async function deleteQuizSet(quizSetId, signal) {
  if (!nonempty(quizSetId)) throw new Error('퀴즈를 선택해 주세요.')
  const id = quizSetId.trim()
  const csrf = await getCsrfToken(signal)
  const body = await read(await fetch('/api/quiz/quiz-sets', {
    method: 'DELETE', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify({ quizSetId: id }),
  }))
  if (body?.ok !== true) throw new Error('퀴즈 삭제 응답이 올바르지 않습니다.')
}
