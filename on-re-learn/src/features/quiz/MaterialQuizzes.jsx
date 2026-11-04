import { useEffect, useRef, useState } from 'react'
import { deleteQuizSet, generateQuizSet, getQuizSets, renameQuizSet } from './api/quizSets.js'
import { defaultQuizCounts, parseQuizCounts } from './quizSpecForm.js'

// * A material change creates fresh state and cancels the previous material's requests.
export default function MaterialQuizzes({ materialId }) {
  return <QuizPanel key={materialId} materialId={materialId} />
}

function QuizPanel({ materialId }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({ status: 'idle', sets: null })
  const [counts, setCounts] = useState(() => ({ mcqCount: '2', tfCount: '1', shortCount: '0' }))
  const [formError, setFormError] = useState('')
  const [editing, setEditing] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(null)
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])

  async function load(generate = false) {
    // ! The ref closes the gap before React renders the disabled button.
    if (request.current) return
    let spec
    if (generate) {
      try { spec = parseQuizCounts(counts) } catch (error) { setFormError(error.message); return }
      setFormError('')
    }
    const controller = new AbortController()
    request.current = controller
    setState((previous) => ({ ...previous, status: generate ? 'generating' : 'loading', stage: 'preparing', error: '', notice: '' }))
    let generated = false
    try {
      if (generate) {
        await generateQuizSet(materialId, { spec, signal: controller.signal, onEvent: event => {
          if (!controller.signal.aborted && event.type === 'stage') setState(previous => ({ ...previous, stage: event.value }))
        } })
        generated = true
      }
      const sets = await getQuizSets(materialId, controller.signal)
      if (!controller.signal.aborted) setState({
        status: 'ready', sets, notice: generated ? '새 퀴즈를 생성했습니다.' : '',
      })
    } catch (error) {
      // ! A failed refresh must not erase existing sets or suggest generating again.
      if (!controller.signal.aborted) setState((previous) => ({
        ...previous, status: 'error', error: error.message,
        notice: generated ? '퀴즈는 생성됐지만 목록을 갱신하지 못했습니다. 목록을 다시 조회해 주세요.'
          : generate ? '목록을 다시 조회해 생성 여부를 확인한 뒤 재시도해 주세요.' : '',
      }))
    } finally {
      if (request.current === controller) request.current = null
    }
  }


  async function saveTitle(event) {
    event.preventDefault()
    if (request.current || !editing) return
    const controller = new AbortController()
    request.current = controller
    setState((previous) => ({ ...previous, status: 'saving', error: '', notice: '' }))
    let saved = false
    try {
      const updated = await renameQuizSet(editing.id, editing.title, controller.signal)
      if (controller.signal.aborted) return
      saved = true
      setEditing(null)
      // * Keep the confirmed title even if the subsequent list refresh fails.
      setState((previous) => ({
        ...previous, sets: previous.sets.map((quiz) => quiz.id === updated.id ? { ...quiz, ...updated } : quiz),
      }))
      const sets = await getQuizSets(materialId, controller.signal)
      if (!controller.signal.aborted) setState({ status: 'ready', sets, notice: '퀴즈 제목을 수정했습니다.' })
    } catch (error) {
      if (!controller.signal.aborted) setState((previous) => ({
        ...previous, status: 'error', error: error.message,
        notice: saved ? '제목은 저장됐지만 목록을 갱신하지 못했습니다. 목록을 다시 조회해 주세요.' : '',
      }))
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  async function removeSet(id) {
    if (request.current || confirmingDelete !== id) return
    const controller = new AbortController()
    request.current = controller
    setState((previous) => ({ ...previous, status: 'deleting', error: '', notice: '' }))
    let deleted = false
    try {
      await deleteQuizSet(id, controller.signal)
      if (controller.signal.aborted) return
      deleted = true
      setConfirmingDelete(null)
      setEditing(null)
      // * Keep the confirmed deletion visible even if the list refresh fails.
      setState((previous) => ({ ...previous, sets: previous.sets.filter((quiz) => quiz.id !== id) }))
      const sets = await getQuizSets(materialId, controller.signal)
      if (!controller.signal.aborted) setState({ status: 'ready', sets, notice: '퀴즈와 풀이 기록을 삭제했습니다.' })
    } catch (error) {
      if (!controller.signal.aborted) setState((previous) => ({
        ...previous, status: 'error', error: error.message,
        notice: deleted ? '삭제됐지만 목록을 갱신하지 못했습니다. 다시 조회해 주세요.'
          : '목록을 다시 조회해 삭제 여부를 확인해 주세요.',
      }))
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  const busy = ['loading', 'generating', 'saving', 'deleting'].includes(state.status)
  return <div>
    <button type="button" aria-expanded={open} onClick={() => {
      setOpen(!open)
      if (!open && state.status === 'idle') load()
    }}>{open ? '퀴즈 닫기' : '퀴즈 보기'}</button>
    {open && <section aria-label="자료 퀴즈" aria-busy={busy}>
      <h4>퀴즈 목록</h4>
      <button type="button" disabled={busy} onClick={() => load()}>퀴즈 목록 다시 조회</button>
      <fieldset disabled={busy}>
        <legend>생성할 문항 수</legend><p>PDF를 바탕으로 개념의 차이와 적용을 묻습니다.</p>
        <button type="button" onClick={() => setCounts({ mcqCount: '2', tfCount: '1', shortCount: '0' })}>빠르게 3문항</button>
        {Object.entries({ mcqCount: '객관식', tfCount: 'OX', shortCount: '단답형' }).map(([key, label]) =>
          <label key={key}>{label} 문항 수
            <input type="text" inputMode="numeric" value={counts[key]} onChange={(event) => {
              setCounts((previous) => ({ ...previous, [key]: event.target.value }))
              setFormError('')
            }} />
          </label>)}
        <button type="button" onClick={() => { setCounts({ ...defaultQuizCounts }); setFormError('') }}>기본값 복원</button>
      </fieldset>
      {state.status === 'generating' && <p role="status">{({preparing:'자료 준비 중', generating:'문항 생성 중', validating:'문항 형식·개수 확인 중',grounding:'원문 근거 확인 중', reviewing:'문항 검수 중', saving:'퀴즈 저장 중'})[state.stage] || '생성 중'}</p>}
      {formError && <p role="alert">{formError}</p>}
      <button type="button" disabled={busy || state.status !== 'ready'} onClick={() => load(true)}>
        {state.status === 'generating' ? '퀴즈 생성 중…' : '새 퀴즈 생성'}
      </button>
      <p>기본 구성은 객관식 6개 · OX 3개 · 단답형 1개입니다.</p>
      {state.status === 'loading' && <p role="status">퀴즈 목록을 불러오는 중입니다.</p>}
      {state.status === 'generating' && <p role="status">퀴즈를 생성하고 있습니다.</p>}
      {state.status === 'deleting' && <p role="status">퀴즈를 삭제하고 있습니다.</p>}
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      {state.status === 'ready' && state.sets.length === 0 && <p>생성된 퀴즈가 없습니다.</p>}
      {state.sets?.length > 0 && <ul>{state.sets.map((quiz) => <li key={quiz.id}>
        <strong>{quiz.title || '제목 없는 퀴즈'}</strong>
        {editing?.id === quiz.id ? <form onSubmit={saveTitle}>
          <label>퀴즈 제목
            <input type="text" value={editing.title} disabled={busy}
              onChange={(event) => setEditing({ id: quiz.id, title: event.target.value })} />
          </label>
          <button type="submit" disabled={busy}>{state.status === 'saving' ? '제목 저장 중…' : '제목 저장'}</button>
          <button type="button" disabled={busy} onClick={() => setEditing(null)}>수정 취소</button>
        </form> : <button type="button" disabled={busy}
          onClick={() => setEditing({ id: quiz.id, title: quiz.title ?? '' })}>제목 수정</button>}
        {confirmingDelete === quiz.id ? <div>
          <p>이 퀴즈와 모든 문항, 진행 중·완료 풀이 및 답안을 영구 삭제합니다. 통계에서도 제외됩니다.</p>
          <button type="button" disabled={busy} onClick={() => removeSet(quiz.id)}>삭제 확인</button>
          <button type="button" disabled={busy} onClick={() => setConfirmingDelete(null)}>삭제 취소</button>
        </div> : <button type="button" disabled={busy}
          onClick={() => { setEditing(null); setConfirmingDelete(quiz.id) }}>퀴즈 삭제</button>}

        {' · '}{quiz.itemCount}문항
        {' · '}<time dateTime={quiz.createdAt}>{new Date(quiz.createdAt).toLocaleString('ko-KR')}</time>
        <p>{!quiz.latestAttempt ? '미풀이' : quiz.latestAttempt.status === 'IN_PROGRESS'
          ? '풀이 중' : quiz.latestAttempt.score === null
            ? '제출 완료 · 점수 미확정'
            : `풀이 완료 · ${quiz.latestAttempt.score}${quiz.latestAttempt.maxScore === null ? '점' : ` / ${quiz.latestAttempt.maxScore}점`}`}</p>
      {quiz.latestAttempt && ['SUBMITTED', 'GRADED'].includes(quiz.latestAttempt.status) &&
          <a href={`/quiz/result?${new URLSearchParams({ attemptId: quiz.latestAttempt.id })}`}>결과 보기</a>}
      {(!quiz.latestAttempt || quiz.latestAttempt.status === 'IN_PROGRESS') &&
          <a href={`/quiz/take?${new URLSearchParams({ quizSetId: quiz.id })}`}>{quiz.latestAttempt ? '이어 풀기' : '풀이 시작'}</a>}
      </li>)}</ul>}
    </section>}
  </div>
}
