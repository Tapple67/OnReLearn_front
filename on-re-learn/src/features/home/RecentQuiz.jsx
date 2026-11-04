import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getRecentQuiz } from './api/recentQuiz.js'

export default function RecentQuiz() {
  const [state, setState] = useState({ status: 'loading' })
  const request = useRef(null)

  function load() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    getRecentQuiz(controller.signal).then((items) => {
      if (!controller.signal.aborted) setState({ status: 'ready', items })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '최근 퀴즈를 불러오지 못했습니다.',
      })
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    getRecentQuiz(controller.signal).then((items) => {
      if (!controller.signal.aborted) setState({ status: 'ready', items })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '최근 퀴즈를 불러오지 못했습니다.',
      })
    })
    return () => request.current?.abort()
  }, [])

  return <section aria-label="최근 퀴즈" className="mypage-quiz-overview">
    <h2>최근 퀴즈</h2>
    {state.status === 'loading' && <p>최근 퀴즈를 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <><p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={load}>다시 조회</button></>}
    {state.status === 'ready' && <>
      {state.items.length === 0 ? <p>시작한 퀴즈가 아직 없습니다.</p> : <ul>
        {state.items.map((item) => <li key={item.attemptId}>
          <Link to={item.status === 'IN_PROGRESS'
            ? `/quiz/take?${new URLSearchParams({ quizSetId: item.quizSetId })}`
            : `/quiz/result?${new URLSearchParams({ attemptId: item.attemptId })}`}>
            {item.title} · {item.status === 'IN_PROGRESS' ? '이어 풀기' : '결과 보기'}
          </Link>
        </li>)}
      </ul>}
      <button type="button" onClick={load}>최근 퀴즈 새로고침</button>
    </>}
  </section>
}
