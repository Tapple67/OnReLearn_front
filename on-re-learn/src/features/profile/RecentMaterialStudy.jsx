import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getRecentMaterialStudy } from './api/recentMaterialStudy.js'

// * compact는 홈의 "최근 활동" 안에 들어갈 때 쓴다. 제목을 낮추고 새로고침은 부모가 맡는다.
export default function RecentMaterialStudy({ limit = 20, compact = false }) {
  const [state, setState] = useState({ status: 'loading' })
  const request = useRef(null)

  function load() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    getRecentMaterialStudy(controller.signal).then((items) => {
      if (!controller.signal.aborted) setState({ status: 'ready', items })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '최근 자료 학습을 불러오지 못했습니다.',
      })
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    getRecentMaterialStudy(controller.signal).then((items) => {
      if (!controller.signal.aborted) setState({ status: 'ready', items })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '최근 자료 학습을 불러오지 못했습니다.',
      })
    })
    return () => controller.abort()
  }, [])

  return <section aria-label="최근 자료 학습" className="mypage-quiz-overview">
    {compact ? <h3>자료 학습</h3> : <h2>최근 자료 학습</h2>}
    {state.status === 'loading' && <p>최근 자료 학습을 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <><p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={load}>다시 조회</button></>}
    {state.status === 'ready' && <>
      {state.items.length === 0 ? <p>학습한 자료가 아직 없습니다.</p> : <ul>
        {state.items.slice(0, limit).map((item) => <li key={`${item.materialId}:${item.studyDate}`}>
          {item.subjectId ? <Link to={`/record?${new URLSearchParams({ subjectId: item.subjectId, materialId: item.materialId, page: '1' })}`}>
            {item.title}</Link> : <span>{item.title}</span>}{compact ? <small>{item.studyDate}</small> : <> · {item.studyDate}</>}
        </li>)}
      </ul>}
      {!compact && <button type="button" onClick={load}>최근 자료 새로고침</button>}
    </>}
  </section>
}
