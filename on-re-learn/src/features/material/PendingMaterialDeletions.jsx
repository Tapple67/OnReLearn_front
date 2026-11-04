import { useEffect, useState } from 'react'
import { getPendingDeletions } from './api/materialDeletion.js'
import MaterialDeleteButton from './MaterialDeleteButton.jsx'

export default function PendingMaterialDeletions({ revision, onFinished, compact = false }) {
  const [state, setState] = useState({ status: 'loading' })
  const [reload, setReload] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getPendingDeletions(controller.signal)
      .then((items) => { if (!controller.signal.aborted) setState({ status: 'ready', items }) })
      .catch((error) => { if (!controller.signal.aborted) setState({ status: 'error', message: error.message }) })
    return () => controller.abort()
  }, [revision, reload])

  if (compact && (state.status === 'loading' || (state.status === 'ready' && state.items.length === 0))) return null
  function finished(notice) { setReload((value) => value + 1); onFinished?.(notice) }
  return <section aria-label="미완료 자료 삭제">
    <h3>미완료 자료 삭제</h3>
    <p>내 계정 전체에서 자료 삭제가 아직 완료되지 않은 항목입니다.</p>
    <button type="button" onClick={() => setReload((value) => value + 1)}>삭제 목록 새로고침</button>
    {state.status === 'loading' && <p>불러오는 중입니다.</p>}
    {state.status === 'error' && <p role="alert">{state.message}</p>}
    {state.status === 'ready' && (state.items.length === 0 ? <p>미완료 자료 삭제가 없습니다.</p>
      : <ul>{state.items.map((item) => <li key={item.materialId}>
        {new Date(item.requestedAt).toLocaleString()} · 자료 {item.materialId}
        {' '}<MaterialDeleteButton materialId={item.materialId} retry onFinished={finished} />
      </li>)}</ul>)}
  </section>
}
