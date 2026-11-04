import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getAttemptResult } from './api/getAttemptResult.js'
import { generateQuizSet } from './api/quizSets.js'
import { choiceMark } from './quizSheet.js'
import { answerText, choiceMarks, gradeMark, pointsText, resultCounts, verdictOf } from './resultText.js'
import styles from './QuizSheet.module.css'
import '../auth/auth.css'

export default function QuizResultPage() {
  const [params] = useSearchParams()
  const attemptId = params.get('attemptId') || ''
  return <Result key={attemptId} attemptId={attemptId} />
}

function Result({ attemptId }) {
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [onlyWrong, setOnlyWrong] = useState(false)
  useEffect(() => {
    if (!attemptId.trim()) return
    const controller = new AbortController()
    getAttemptResult(attemptId, controller.signal).then((attempt) => {
      if (!controller.signal.aborted) setState({ status: 'ready', attempt })
    }).catch((error) => {
      // ! Do not retain answer keys on an authorization failure or display a previous attempt.
      if (!controller.signal.aborted) setState({ status: 'error', message: error.message, code: error.status })
    })
    return () => controller.abort()
  }, [attemptId, revision])
  const attempt = state.attempt
  const answers = new Map(attempt?.answers.map((answer) => [answer.quizItemId, answer]) ?? [])
  const items = attempt?.quizSet.items ?? []
  const counts = resultCounts(items, answers)
  // * 다시 조회해 오답이 없어져도 빈 목록으로 남지 않게 전체 보기로 돌아간다.
  const filtering = onlyWrong && counts.wrong > 0
  const reload = () => { setState({ status: 'loading' }); setRevision((value) => value + 1) }
  if (!attempt) return <main className="auth-page"><section className="auth-card auth-card-study" aria-live="polite">
    <p className="auth-eyebrow">ON RE:LEARN</p><h1>퀴즈 결과</h1>
    {!attemptId.trim() ? <p role="alert">조회할 풀이를 선택해 주세요.</p> : <>
      {state.status === 'loading' && <p role="status">결과를 불러오는 중입니다.</p>}
      {state.status === 'error' && <p role="alert">{state.message}
        {state.code === 401 && <> <Link to="/login">로그인</Link></>}</p>}
      <button type="button" className="study-action-secondary" disabled={state.status === 'loading'} onClick={reload}>결과 다시 조회</button>
    </>}
    <Link to="/home">학습 홈으로</Link>
  </section></main>
  return <main className={styles.page}><section className={styles.gradedSheet} aria-live="polite">
    <header className={styles.header}>
      <h1>{attempt.quizSet.title || '제목 없는 퀴즈'}</h1>
      <p className={styles.score}>{attempt.score === null ? '점수 미확정' : <><strong>{attempt.score}</strong>점</>}
        {attempt.maxScore !== null && ` / ${attempt.maxScore}점`}</p>
      <dl className={styles.counts}>
        <div><dt>정답</dt><dd>{counts.correct}</dd></div>
        <div><dt>오답</dt><dd>{counts.wrong}</dd></div>
        {counts.pending > 0 && <div><dt>미확정</dt><dd>{counts.pending}</dd></div>}
      </dl>
      <p className={styles.guide}>{attempt.status === 'GRADED' ? '채점 완료' : '제출 완료'}
        {attempt.submittedAt && <>, <time dateTime={attempt.submittedAt}>{new Date(attempt.submittedAt).toLocaleString('ko-KR')}</time> 제출</>}</p>
    </header>
    <WrongReview key={attempt.id} attempt={attempt} pending={counts.pending} />
    {items.length === 0 ? <p>문항이 없습니다.</p> : <div className={styles.filter} role="group" aria-label="문항 보기">
      <button type="button" aria-pressed={!filtering} onClick={() => setOnlyWrong(false)}>전체 {items.length}</button>
      <button type="button" aria-pressed={filtering} disabled={counts.wrong === 0} onClick={() => setOnlyWrong(true)}>오답만 {counts.wrong}</button>
    </div>}
    <ol className={styles.gradedItems}>{items.map((item, index) => {
      const answer = answers.get(item.id)
      const verdict = verdictOf(answer)
      if (filtering && verdict !== 'wrong') return null
      const marks = item.type === 'mcq' ? choiceMarks(item.choices, answer?.response, item.answerKey) : null
      const grade = gradeMark(verdict)
      return <li key={item.id} className={styles.graded} data-verdict={verdict}>
        {/* * 번호는 걸러 볼 때도 원래 문항 번호를 유지한다. */}
        {/* ! Render saved/AI content as text, never generated HTML. */}
        <h2 className={styles.stem}>
          <span className={styles.number}>{grade.mark && <span className={styles.gradeMark} aria-hidden="true">{grade.mark}</span>}{index + 1}.</span>
          <span className={styles.text}><span className={styles.verdictLabel}>{grade.label}. </span>{item.question}<span className={styles.points}>{pointsText(answer, item)}</span></span>
        </h2>
        {verdict === 'pending' && <p className={styles.topic}>채점 미확정</p>}
        {item.topic && <p className={styles.topic}>주제: {item.topic}</p>}
        <div className={styles.answer}>
          {item.choices && <ul className={styles.gradedChoices}>{item.choices.map((choice, choiceIndex) => {
            const mine = marks?.mine === choiceIndex
            const correct = marks?.correct === choiceIndex
            return <li key={choiceIndex} className={styles.gradedChoice} data-correct={correct} data-mine={mine}>
              <span className={styles.mark} aria-hidden="true">{choiceMark(choiceIndex)}</span>
              <span className={`${styles.text} ${styles.choiceText}`}>{choice}</span>
              <span className={styles.tags}>{mine && <span className={styles.tagMine}>내 답</span>}{correct && <span>정답</span>}</span>
            </li>
          })}</ul>}
          {/* * 객관식은 보기에 표시되므로 표시할 수 없는 값(미응답 등)이 있을 때만 글로 적는다. */}
          {(!marks || marks.mine === null || marks.correct === null) && <dl className={styles.answers}>
            <div><dt>내 답안</dt><dd className={`${styles.text} ${styles.myAnswer}`}>{answerText(item, answer?.response)}</dd></div>
            <div><dt>정답</dt><dd className={styles.text}>{answerText(item, item.answerKey, true)}</dd></div>
          </dl>}
          {item.explanation && <p className={`${styles.text} ${styles.explanation}`}><strong>해설</strong> {item.explanation}</p>}
          {answer?.feedback && <p className={`${styles.text} ${styles.explanation}`}><strong>피드백</strong> {answer.feedback}</p>}
        </div>
      </li>
    })}</ol>
    <footer className={styles.footer}>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={reload}>결과 다시 조회</button>
        <Link className={styles.home} to="/home">학습 홈으로</Link>
      </div>
    </footer>
  </section></main>
}


function WrongReview({ attempt, pending }) {
  const navigate = useNavigate()
  const request = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const wrongCount = attempt.answers.filter((answer) => answer.isCorrect === false).length
  // ! Leaving/reloading the result cancels the client request and isolates late responses.
  useEffect(() => () => request.current?.abort(), [])

  async function createReview() {
    if (request.current || wrongCount === 0) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const result = await generateQuizSet(attempt.quizSet.materialId, {
        purpose: 'WRONG_REVIEW', sourceAttemptId: attempt.id, signal: controller.signal,
      })
      if (!controller.signal.aborted) {
        navigate(`/quiz/take?${new URLSearchParams({ quizSetId: result.quizSetId })}`)
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message || '오답 복습 퀴즈를 생성하지 못했습니다.')
    } finally {
      if (!controller.signal.aborted) {
        request.current = null
        setBusy(false)
      }
    }
  }

  // * 채점 전 문항이 있으면 오답이 없다고 단정하지 않는다.
  if (wrongCount === 0) return <p className={styles.review}>{pending > 0 ? '채점이 끝나지 않은 문항이 있어 오답을 아직 알 수 없습니다.' : '복습할 오답이 없습니다.'}</p>
  return <div className={styles.review}>
    <button type="button" disabled={busy} aria-busy={busy} onClick={createReview}>
      {busy ? '오답 복습 생성 중...' : `오답 변형 퀴즈 (${wrongCount})`}
    </button>
    <p>틀린 문항을 바탕으로 객관식 5개, OX 3개, 단답형 2개를 생성합니다.</p>
    {busy && <p role="status">완료되면 새 퀴즈 풀이로 이동합니다. 화면을 떠나도 생성된 퀴즈는 목록에 남을 수 있습니다.</p>}
    {error && <p role="alert">{error}</p>}
  </div>
}
