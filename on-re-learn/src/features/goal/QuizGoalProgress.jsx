import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getQuizGoalProgress } from './api/quizProgress.js'

function fetchProgress(controller, setState) {
  getQuizGoalProgress(controller.signal).then((progress) => {
    if (!controller.signal.aborted) setState({ status: 'ready', progress })
  }).catch((error) => {
    if (!controller.signal.aborted) setState({
      status: error?.status === 401 ? 'unauthorized' : 'error',
      message: error instanceof Error ? error.message : '퀴즈 진행률을 불러오지 못했습니다.',
    })
  })
}

export default function QuizGoalProgress({ goal }) {
  const [state, setState] = useState({ status: 'loading' })
  const request = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    fetchProgress(controller, setState)
    return () => controller.abort()
  }, [])

  function retry() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    fetchProgress(controller, setState)
  }

  const progress = state.progress
  return <section aria-label="퀴즈 목표 진행률" className="quiz-goal-progress">
    <h3>퀴즈 목표 진행률</h3>
    {state.status === 'loading' && <p>진행률을 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <>
      <p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={retry}>진행률 다시 조회</button>
    </>}
    {state.status === 'ready' && progress && <>
      <p>오늘 완료한 퀴즈 {progress.todayCount}회 / 목표 {goal.dailyQuizGoal}회 · {progress.todayPercent}%</p>
      <progress aria-label="오늘 퀴즈 목표 진행률" value={progress.todayPercent} max="100" />
      <p>이번 주 완료한 퀴즈 {progress.weeklyCount}회 / 목표 {goal.weeklyQuizGoal}회 · {progress.weeklyPercent}%</p>
      <progress aria-label="이번 주 퀴즈 목표 진행률" value={progress.weeklyPercent} max="100" />
      <p>이번 주는 월요일부터 일요일까지, 한국 시간 기준입니다.</p>
      <button type="button" onClick={retry}>진행률 새로고침</button>
    </>}
  </section>
}
