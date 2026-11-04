import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getAttemptResult } from './api/getAttemptResult.js'
import { generateQuizSet } from './api/quizSets.js'
import { answerText } from './resultText.js'
import '../auth/auth.css'

export default function QuizResultPage() {
  const [params] = useSearchParams()
  const attemptId = params.get('attemptId') || ''
  return <Result key={attemptId} attemptId={attemptId} />
}

function Result({ attemptId }) {
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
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
  return <main className="auth-page"><section className="auth-card" aria-live="polite">
    <p className="auth-eyebrow">ON RE:LEARN</p><h1>퀴즈 결과</h1>
    {!attemptId.trim() ? <p role="alert">조회할 풀이를 선택해 주세요.</p> : <>
      {state.status === 'loading' && <p role="status">결과를 불러오는 중입니다.</p>}
      {state.status === 'error' && <p role="alert">{state.message}
        {state.code === 401 && <> <Link to="/login">로그인</Link></>}</p>}
      <button type="button" disabled={state.status === 'loading'} onClick={() => {
        setState({ status: 'loading' }); setRevision((value) => value + 1)
      }}>결과 다시 조회</button>
      {attempt && <>
        <h2>{attempt.quizSet.title || '제목 없는 퀴즈'}</h2>
        <p>{attempt.status === 'GRADED' ? '채점 완료' : '제출 완료'}</p>
        <p>{attempt.score === null ? '점수 미확정' : `${attempt.score}점`}
          {attempt.maxScore !== null && ` / ${attempt.maxScore}점`}</p>
        {attempt.submittedAt && <p>제출 시각: <time dateTime={attempt.submittedAt}>
          {new Date(attempt.submittedAt).toLocaleString('ko-KR')}</time></p>}
        <WrongReview key={attempt.id} attempt={attempt} />
        {attempt.quizSet.items.length === 0 && <p>문항이 없습니다.</p>}
        <ol>{attempt.quizSet.items.map((item) => {
          const answer = answers.get(item.id)
          return <li key={item.id}>
            <h3 style={{ whiteSpace: 'pre-wrap' }}>{item.question}</h3>
            {item.topic && <p>주제: {item.topic}</p>}
            {item.choices && <ol>{item.choices.map((choice, index) => <li key={index}>{choice}</li>)}</ol>}
            <p>{answer?.isCorrect == null ? '채점 미확정' : answer.isCorrect ? '정답' : '오답'}
              {' · '}{answer?.earned == null ? '득점 미확정' : `${answer.earned}점`} / {item.points}점</p>
            {/* ! Render saved/AI content as text, never generated HTML. */}
            <p style={{ whiteSpace: 'pre-wrap' }}>내 답안: {answerText(item, answer?.response)}</p>
            <p style={{ whiteSpace: 'pre-wrap' }}>정답: {answerText(item, item.answerKey, true)}</p>
            {item.explanation && <p style={{ whiteSpace: 'pre-wrap' }}>해설: {item.explanation}</p>}
            {answer?.feedback && <p style={{ whiteSpace: 'pre-wrap' }}>피드백: {answer.feedback}</p>}
          </li>
        })}</ol>
      </>}
    </>}
    <Link to="/home">학습 홈으로</Link>
  </section></main>
}


function WrongReview({ attempt }) {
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

  return <div>
    <button type="button" disabled={busy || wrongCount === 0} aria-busy={busy} onClick={createReview}>
      {busy ? '오답 복습 생성 중...' : `오답 변형 퀴즈 (${wrongCount})`}
    </button>
    <p>틀린 문항을 바탕으로 객관식 5개, OX 3개, 단답형 2개를 생성합니다.</p>
    {wrongCount === 0 && <p>복습할 오답이 없습니다.</p>}
    {busy && <p role="status">완료되면 새 퀴즈 풀이로 이동합니다. 화면을 떠나도 생성된 퀴즈는 목록에 남을 수 있습니다.</p>}
    {error && <p role="alert">{error}</p>}
  </div>
}
