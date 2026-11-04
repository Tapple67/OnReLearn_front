import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getMaterialStatus } from './api/getMaterialStatus.js'

const labels = {
  NOT_SCHEDULED: '처리 작업이 등록되지 않았습니다.',
  PENDING: '텍스트 추출 대기 중',
  RUNNING: '텍스트 추출 중',
  DONE: '텍스트 추출 완료',
  FAILED: '텍스트 추출 실패',
}

export default function MaterialProcessingStatus({ materialId }) {
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const active = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    // * 자료별 상태를 처음 열 때와 사용자가 다시 확인할 때만 조회한다.
    getMaterialStatus(materialId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setState(result === null ? { status: 'unauthorized' } : { status: 'ready', result })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
      })
    return () => controller.abort()
  }, [materialId, revision])

  function refresh() {
    active.current?.abort()
    setState({ status: 'loading' })
    setRevision((value) => value + 1)
  }

  if (state.status === 'loading') return <div className="workspace-processing" data-state="loading">
    <span role="status" className="workspace-processing-message">처리 상태 확인 중…</span>
  </div>
  if (state.status === 'unauthorized') return <div className="workspace-processing" data-state="unauthorized">
    <span className="workspace-processing-message">로그인이 필요합니다. <Link to="/login">로그인</Link></span>
  </div>
  if (state.status === 'error') return <div className="workspace-processing" data-state="error">
    <span role="alert" className="workspace-processing-message">{state.message}</span>
    <button type="button" onClick={refresh}>다시 확인</button>
  </div>
  return <div className="workspace-processing" data-state={state.result.status}>
    <span role="status" className="workspace-processing-message">{labels[state.result.status]}
      {state.result.status === 'PENDING' || state.result.status === 'RUNNING'
        ? ` (${state.result.attempts}/${state.result.maxAttempts}회 시도)` : ''}</span>
    <button type="button" onClick={refresh}>처리 상태 새로고침</button>
  </div>
}
