import { useEffect, useRef, useState } from 'react'
import SummaryContent from './SummaryContent.jsx'
import { generateSummary, getSummary } from './api/summaries.js'

export default function MaterialSummary({ materialId }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({ status: 'idle', summary: null })
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])

  async function load(generate = false) {
    // ! Prevent duplicate generation; abort on unmount and ignore late responses.
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setOpen(true)
    setState((previous) => ({ ...previous, status: generate ? 'generating' : 'loading', error: '', notice: '', draft: '' }))
    try {
      const summary = await (generate ? generateSummary : getSummary)(materialId, controller.signal, (event) => {
        if (!controller.signal.aborted && event.type === 'delta') setState(previous => ({ ...previous, draft: (previous.draft || '') + event.value }))
      })
      if (!controller.signal.aborted) setState({
        status: 'ready', summary,
        notice: generate ? (summary.reused ? '기존 요약을 재사용했습니다.' : '요약을 생성했습니다.') : '',
      })
    } catch (error) {
      // * Keep the saved summary visible when generation or a refresh fails.
      if (!controller.signal.aborted) setState((previous) => ({ ...previous, status: 'error', error: error.message }))
    } finally {
      if (request.current === controller) request.current = null
    }
  }
  const busy = state.status === 'loading' || state.status === 'generating'
  return <div>
    <button type="button" aria-expanded={open} onClick={() => {
      if (open) setOpen(false)
      else { setOpen(true); if (state.status === 'idle') load() }
    }}>{open ? '요약 닫기' : '요약 보기'}</button>
    {open && <section aria-label="자료 요약" aria-busy={busy}>
      <button type="button" disabled={busy} onClick={() => load(false)}>저장된 요약 다시 조회</button>
      <button type="button" disabled={busy || (state.status === 'error' && !state.summary)}
        onClick={() => load(true)}>{state.status === 'generating' ? '요약 생성 중…' : '요약 생성 / 갱신'}</button>
      {state.status === 'loading' && <p role="status">요약을 불러오는 중입니다.</p>}
      {state.status === 'generating' && <div><p role="status">{state.draft ? '원문 근거가 확인된 문단부터 표시합니다…' : 'AI가 요약을 준비하고 있습니다…'}</p>
        {state.draft && <SummaryContent content={state.draft} />}</div>}
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      {state.status === 'ready' && !state.summary && <p>저장된 요약이 없습니다.</p>}
      {state.summary && <>
        <p>저장된 요약입니다. 자료나 노트를 수정했다면 갱신해 주세요.</p>
        {/* ! Render AI text as escaped text; never inject generated HTML. */}
        <SummaryContent content={state.summary.content} />
      </>}
    </section>}
  </div>
}
