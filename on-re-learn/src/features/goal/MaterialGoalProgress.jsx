import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getMaterialGoalProgress } from './api/materialProgress.js'

export default function MaterialGoalProgress({ goal }) {
  const [state, setState] = useState({ status: 'loading' })
  const request = useRef(null)

  function load() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    getMaterialGoalProgress(controller.signal).then((progress) => {
      if (!controller.signal.aborted) setState({ status: 'ready', progress })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '자료 진행률을 불러오지 못했습니다.',
      })
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    getMaterialGoalProgress(controller.signal).then((progress) => {
      if (!controller.signal.aborted) setState({ status: 'ready', progress })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '자료 진행률을 불러오지 못했습니다.',
      })
    })
    return () => controller.abort()
  }, [])

  const progress = state.progress
  return <section aria-label="자료 목표 진행률" className="quiz-goal-progress">
    <h3>자료 목표 진행률</h3>
    {state.status === 'loading' && <p>진행률을 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <><p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={load}>진행률 다시 조회</button></>}
    {state.status === 'ready' && progress && <>
      <p>오늘 학습한 자료 {progress.todayCount}건 / 목표 {goal.dailyMaterialGoal}건 · {progress.todayPercent}%</p>
      <progress aria-label="오늘 자료 목표 진행률" value={progress.todayPercent} max="100" />
      <p>이번 주 학습한 자료 {progress.weeklyCount}건 / 목표 {goal.weeklyMaterialGoal}건 · {progress.weeklyPercent}%</p>
      <progress aria-label="이번 주 자료 목표 진행률" value={progress.weeklyPercent} max="100" />
      <p>같은 자료는 한국 시간 기준 하루에 한 번만 셉니다.</p>
      <button type="button" onClick={load}>진행률 새로고침</button>
    </>}
  </section>
}
