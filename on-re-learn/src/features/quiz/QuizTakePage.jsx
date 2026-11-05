import { useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router'
import { startAttempt } from './api/startAttempt.js'
import { submitAttempt } from './api/attemptWrites.js'
import { persistAnswers } from './persistAnswers.js'
import { answerStatus, choiceMark, isAnswered, quizCloseTarget, sheetSummary } from './quizSheet.js'
import styles from './QuizSheet.module.css'
import '../auth/auth.css'

const resultUrl = (id) => '/quiz/result?' + new URLSearchParams({ attemptId: id })
const emptyAnswer = (type) => type === 'mcq' ? { selectedIndex: null } : type === 'tf' ? { value: null } : { text: '' }

export default function QuizTakePage() {
 const [params] = useSearchParams()
 const id = params.get('quizSetId') || ''
 return <Attempt key={id} quizSetId={id} />
}

function Attempt({ quizSetId }) {
 const navigate = useNavigate()
 const [state, setState] = useState({ status: 'loading' })
 const [revision, setRevision] = useState(0)
 useEffect(() => {
  if (!quizSetId.trim()) return
  const controller = new AbortController()
  startAttempt(quizSetId, controller.signal).then(value => {
   if (controller.signal.aborted) return
   if (value.status === 'already-submitted') navigate(resultUrl(value.attemptId), { replace: true })
   else setState({ status: 'ready', value })
  }).catch(error => {
   if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
  })
  return () => controller.abort()
 }, [quizSetId, revision, navigate])
 if (state.status === 'ready') return <AnswerForm attempt={state.value} />
 return <main className="auth-page"><section className="auth-card auth-card-study">
 <h1>퀴즈 풀이</h1>
 {!quizSetId.trim() ? <p role="alert">풀이할 퀴즈를 선택해 주세요.</p> : state.status === 'loading'
  ? <p role="status">풀이를 불러오는 중입니다.</p> : <>
   <p role="alert">{state.message}</p>
   <button onClick={() => { setState({ status: 'loading' }); setRevision(value => value + 1) }}>다시 불러오기</button>
  </>}
 <Link to="/home">학습 홈으로</Link>
 </section></main>
}

function AnswerForm({ attempt }) {
 const navigate = useNavigate()
 const items = attempt.quizSet.items
 const initial = () => {
  const existing = new Map(attempt.existingAnswers.map(answer => [answer.quizItemId, answer.response]))
  return new Map(items.map(item => [item.id, existing.get(item.id) ?? emptyAnswer(item.type)]))
 }
 const [responses, setResponses] = useState(initial)
 const [saved, setSaved] = useState(initial)
 const [busy, setBusy] = useState(false)
 const [error, setError] = useState(null)
 const [notice, setNotice] = useState('')
 const [confirm, setConfirm] = useState(false)
 const request = useRef(null)
 const leaving = useRef(false)
 const dirty = items.some(item => JSON.stringify(responses.get(item.id)) !== JSON.stringify(saved.get(item.id)))
 const blocker = useBlocker(() => !leaving.current && (dirty || request.current !== null))
 useEffect(() => () => request.current?.abort(), [])
 useEffect(() => {
  if (!dirty && !busy) return
  // ! A reload cannot await saves, so retain the browser's unsaved-work confirmation.
  const warn = event => { event.preventDefault(); event.returnValue = '' }
  window.addEventListener('beforeunload', warn)
  return () => window.removeEventListener('beforeunload', warn)
 }, [dirty, busy])

 async function save(submit = false, move = false) {
  if (request.current) return
  const controller = new AbortController()
  request.current = controller
  setBusy(true); setError(null); setNotice('')
  try {
   await persistAnswers(attempt.attemptId, items, responses, saved, (id, response) => {
    if (!controller.signal.aborted) setSaved(previous => new Map(previous).set(id, response))
   }, controller.signal)
   if (controller.signal.aborted) return
   if (submit) {
    await submitAttempt(attempt.attemptId, controller.signal)
    if (controller.signal.aborted) return
    // ! Only confirmed submission bypasses the unsaved-navigation guard.
    leaving.current = true
    navigate(resultUrl(attempt.attemptId), { replace: true })
   } else if (move && blocker.state === 'blocked') blocker.proceed()
   else setNotice('답안을 저장했습니다.')
  } catch (failure) {
   if (!controller.signal.aborted) setError(failure)
  } finally {
   if (request.current === controller) request.current = null
   if (!controller.signal.aborted) { setBusy(false); setConfirm(false) }
  }
 }
 function change(id, response) {
  if (request.current) return
  setResponses(previous => new Map(previous).set(id, response))
  setNotice(''); setError(null)
 }
 const disabled = busy || confirm || blocker.state === 'blocked' || error?.status === 409
 const summary = sheetSummary(items)
 const status = answerStatus(items, responses)
 // ! 해시 링크는 라우터 이동으로 잡혀 미저장 경고가 뜰 수 있으므로 스크롤만 옮긴다.
 function goTo(index) {
  const target = document.getElementById(`question-${index}`)
  target?.scrollIntoView()
  target?.focus({ preventScroll: true })
 }
 return <main className={styles.page}><div className={styles.layout}><section className={styles.sheet}>
 <header className={styles.header}>
  <h1>{attempt.quizSet.title || '퀴즈 풀이'}</h1>
  <p className={styles.meta}>{summary.count}문항{summary.composition && ` (${summary.composition})`}, 총 {summary.points}점</p>
  <p className={styles.guide}>답안을 저장한 후 제출합니다. 제출 후에는 수정할 수 없습니다.</p>
 </header>
 {!items.length && <p>문항이 없습니다.</p>}
 {items.map((item, index) => {
  const response = responses.get(item.id)
  return <fieldset key={item.id} id={`question-${index}`} tabIndex={-1} className={styles.question} disabled={disabled}>
   <legend><span className={styles.stem}><span>{index + 1}.</span>
    <span>{item.question}<span className={styles.points}>[{item.points}점]</span></span></span></legend>
   {item.topic && <p className={styles.topic}>주제: {item.topic}</p>}
   <div className={styles.answer}>
    {item.type === 'mcq' && <>
     {item.choices.map((choice, choiceIndex) => <label key={choiceIndex} className={styles.choice}>
      <input type="radio" name={item.id} checked={response.selectedIndex === choiceIndex}
       onChange={() => change(item.id, { selectedIndex: choiceIndex })} />
      <span className={styles.mark} aria-hidden="true">{choiceMark(choiceIndex)}</span>
      <span className={styles.choiceText}>{choice}</span>
     </label>)}
     {Number.isInteger(response.selectedIndex) && <button type="button" className={styles.clear} onClick={() => change(item.id, { selectedIndex: null })}>선택 지우기</button>}
    </>}
    {item.type === 'tf' && <>
     <div className={styles.oxRow}>{[true, false].map(value => <label key={String(value)} className={styles.ox}>
      <input type="radio" name={item.id} aria-label={value ? 'O' : 'X'} checked={response.value === value}
       onChange={() => change(item.id, { value })} />
      <span aria-hidden="true">{value ? '○' : '✕'}</span>
     </label>)}</div>
     {typeof response.value === 'boolean' && <button type="button" className={styles.clear} onClick={() => change(item.id, { value: null })}>선택 지우기</button>}
    </>}
    {item.type === 'short' && <label className={styles.short}><span>답</span>
     <textarea aria-label="단답형 답안" rows={2} value={typeof response.text === 'string' ? response.text : ''} onChange={event => change(item.id, { text: event.target.value })} />
    </label>}
   </div>
  </fieldset>
 })}
 <footer className={styles.footer}>
  <p className={styles.status} role="status">{busy ? '답안을 처리하는 중입니다.' : notice || (dirty ? '저장하지 않은 답안이 있습니다.' : '')}</p>
  <div className={styles.actions}>
   <button className={styles.secondary} disabled={disabled || !dirty} onClick={() => void save()}>답안 저장</button>
  </div>
 </footer>
 </section>
 {/* * 어느 문항을 보든 제출 확인과 오류가 화면에 보이도록 고정된 현황판에 함께 둔다. 문항이 없어도 닫을 수 있어야 한다. */}
 <nav className={styles.board} aria-label="답안 현황">
  <p className={styles.boardCount}>답한 문항 {status.answered} / {status.total}</p>
  {items.length > 0 && <ol>{items.map((item, index) => {
   const answered = isAnswered(item, responses.get(item.id))
   return <li key={item.id}><button type="button" data-answered={answered} aria-label={`${index + 1}번 문항으로 이동, ${answered ? '답함' : '답하지 않음'}`} onClick={() => goTo(index)}>{index + 1}</button></li>
  })}</ol>}
  <div className={styles.boardActions}>
   <button type="button" className={styles.secondary} disabled={busy || blocker.state === 'blocked'} onClick={() => navigate(quizCloseTarget(window.history.length))}>퀴즈 닫기</button>
   <button type="button" disabled={disabled} onClick={() => setConfirm(true)}>제출하기</button>
  </div>
  {error && <p className={styles.alert} role="alert">{error.message}
   {error.status === 409 && <> <Link to={resultUrl(attempt.attemptId)}>완료된 결과 확인</Link></>}</p>}
  {confirm && <section className={styles.confirm} aria-label="제출 확인">
   <p>{status.unanswered.length > 0 ? `답하지 않은 ${status.unanswered.length}문항(${status.unanswered.join(', ')}번)도 함께 채점합니다.` : '모든 문항에 답했습니다.'} 제출하시겠습니까?</p>
   <div className={styles.actions}>
    <button disabled={busy} onClick={() => void save(true)}>저장 후 제출</button>
    <button className={styles.secondary} disabled={busy} onClick={() => setConfirm(false)}>제출 취소</button>
   </div>
  </section>}
  {blocker.state === 'blocked' && <section className={styles.confirm} aria-label="이동 확인">
   <p>미저장 답안 또는 처리 중인 요청이 있습니다.</p>
   <div className={styles.actions}>
    {error?.status === 409
     ? <button disabled={busy} onClick={() => blocker.proceed()}>입력을 저장하지 않고 이동</button>
     : <button disabled={busy} onClick={() => void save(false, true)}>저장 후 이동</button>}
    <button className={styles.secondary} disabled={busy} onClick={() => blocker.reset()}>이동 취소</button>
   </div>
  </section>}
 </nav>
 </div></main>
}
