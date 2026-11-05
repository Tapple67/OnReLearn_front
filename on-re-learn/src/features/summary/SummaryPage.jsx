import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import WorkspaceHeader from '../../shared/WorkspaceHeader.jsx'
import { getMaterials } from '../material/api/getMaterials.js'
import { generateSummary, getSummary, getSummaryJob } from './api/summaries.js'
import SummaryContent from './SummaryContent.jsx'
import { activeHeading, getSummaryLines, getSummaryOutline, isDetailLine, recordHref, revealScrollTop } from './summaryContent.js'
import styles from './SummaryPage.module.css'

export default function SummaryPage() {
  const [params] = useSearchParams()
  const materialId = params.get('materialId') || ''
  return <SummaryView key={materialId} materialId={materialId} subjectId={params.get('subjectId') || ''} gradeId={params.get('gradeId') || ''} />
}

function SummaryView({ materialId, subjectId, gradeId }) {
  const location = useLocation()
  const navigate = useNavigate()
  // ! 비용이 드는 생성은 이동 상태로만 시작한다. 주소에 넣으면 새로고침할 때마다 다시 생성된다.
  const wantsGeneration = useRef(Boolean(location.state?.generate))
  const [state, setState] = useState({ status: 'loading', summary: null, draft: '' })
  const [title, setTitle] = useState('')
  const [active, setActive] = useState(null)
  const request = useRef(null)
  const chosenUntil = useRef(0)
  const outlineRef = useRef(null)
  const [pastOutline, setPastOutline] = useState(false)
  const [brief, setBrief] = useState(false)

  async function load(generate) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setState((previous) => ({ ...previous, status: generate ? 'generating' : 'loading', error: '', draft: '' }))
    let reading = !generate
    try {
      let joining = generate
      if (!generate) {
        const [summary, job] = await Promise.all([getSummary(materialId, controller.signal), getSummaryJob(materialId, controller.signal)])
        if (controller.signal.aborted) return
        reading = false
        // * 창을 닫아 둔 사이 진행 중이면 새로 만들지 않고 같은 작업에 붙어 이어 본다.
        joining = job.status === 'running'
        setState({ status: joining ? 'generating' : 'ready', summary, draft: '',
          error: job.status === 'failed' ? '이전 요약 생성이 끝나지 못했습니다. 다시 생성해 주세요.' : '' })
      }
      if (!joining) return
      const summary = await generateSummary(materialId, controller.signal, (event) => {
        if (!controller.signal.aborted && event.type === 'delta') setState((previous) => ({ ...previous, draft: previous.draft + event.value }))
      })
      if (!controller.signal.aborted) setState({ status: 'ready', summary, draft: '' })
    } catch (error) {
      // * 생성이 실패해도 저장된 요약은 계속 보여 준다. 읽기 실패는 저장본이 있는지 모르는 상태라 따로 구분한다.
      if (!controller.signal.aborted) setState((previous) => ({ ...previous, status: reading ? 'unread' : 'error', error: error.message }))
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  useEffect(() => {
    if (!materialId) return undefined
    const generate = wantsGeneration.current
    if (generate) navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    void load(generate)
    return () => { request.current?.abort(); request.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 자료가 바뀔 때만 다시 읽는다.
  }, [materialId])

  useEffect(() => {
    if (!subjectId) return undefined
    const controller = new AbortController()
    getMaterials(subjectId, controller.signal)
      .then((materials) => { if (!controller.signal.aborted) setTitle(materials?.find((item) => item.id === materialId)?.title || '') })
      .catch(() => { /* * 제목은 안내용이라 실패해도 요약 표시를 막지 않는다. */ })
    return () => controller.abort()
  }, [materialId, subjectId])

  const generating = state.status === 'generating'
  const content = generating ? state.draft : state.summary?.content || ''
  const outline = getSummaryOutline(content)
  const hasDetail = getSummaryLines(content).some(({ line }) => isDetailLine(line))

  // * 줄이 숨겨지면 글의 높이가 바뀌므로, 읽던 소제목을 화면의 같은 자리에 둔다.
  function chooseView(next) {
    const anchor = active && document.getElementById(active)
    const before = anchor?.getBoundingClientRect().top
    flushSync(() => setBrief(next))
    if (anchor) window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' })
  }

  useEffect(() => {
    function update() {
      setPastOutline(outlineRef.current.getBoundingClientRect().bottom < 0)
      // * 목차를 누른 직후의 스크롤이 방금 고른 항목을 덮어쓰지 않게 한다.
      if (Date.now() < chosenUntil.current) return
      const headings = [...document.querySelectorAll('[id^="summary-"]')].map((element) => ({ id: element.id, top: element.getBoundingClientRect().top }))
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setActive(activeHeading(headings, window.innerHeight, atBottom))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [content])

  useEffect(() => {
    const view = outlineRef.current
    const item = view.querySelector('a[aria-current=true]')
    if (!item) return
    const box = view.getBoundingClientRect()
    const place = item.getBoundingClientRect()
    view.scrollTop = revealScrollTop({ itemTop: place.top, itemBottom: place.bottom, viewTop: box.top, viewBottom: box.bottom, scrollTop: view.scrollTop })
  }, [active])

  const back = `/subject?${new URLSearchParams({ ...(gradeId ? { gradeId } : {}), ...(subjectId ? { subjectId } : {}), materialId })}`
  const pageLink = (page) => recordHref({ subjectId, materialId, gradeId }, page)

  return <main className="workspace-page"><WorkspaceHeader />
    <div className={styles.layout}>
      <nav ref={outlineRef} className={styles.outline} aria-label="요약 목차">
        <Link className={styles.back} to={back}>과목으로 돌아가기</Link>
        {title && <p className={styles.title}>{title}</p>}
        {outline.length > 0 && <ol>{outline.map((entry) => {
          const id = `summary-${entry.index}`
          return <li key={id} data-level={entry.level}>
            <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} onClick={() => { chosenUntil.current = Date.now() + 800; setActive(id) }}>{entry.title}</a>
          </li>
        })}</ol>}
      </nav>
      <div className={styles.body}>
        <div className={styles.actions}>
          <h1>{title ? `${title} 요약` : '요약'}</h1>
          <div className={styles.controls}>
            {hasDetail && <div className={styles.view} role="group" aria-label="요약 보기">
              <button type="button" aria-pressed={brief} onClick={() => chooseView(true)}>핵심</button>
              <button type="button" aria-pressed={!brief} onClick={() => chooseView(false)}>자세히</button>
            </div>}
            {state.status === 'unread'
              ? <button type="button" onClick={() => void load(false)}>다시 불러오기</button>
              : <button type="button" disabled={!materialId || generating || state.status === 'loading'} onClick={() => void load(true)}>
                {generating ? '요약 생성 중…' : state.summary ? '요약 갱신' : '요약 생성'}</button>}
          </div>
        </div>
        {!materialId && <p role="alert">자료를 선택해 주세요.</p>}
        {materialId && state.status === 'loading' && <p role="status">요약을 불러오는 중입니다.</p>}
        {generating && <p role="status">{state.draft ? '근거가 확인된 문장부터 표시합니다…' : 'AI가 요약을 준비하고 있습니다…'} 창을 닫아도 생성은 계속됩니다.</p>}
        {state.error && <p role="alert">{state.error}</p>}
        {state.status === 'ready' && !state.summary && <p className="workspace-empty">저장된 요약이 없습니다. 요약을 생성해 주세요.</p>}
        {/* ! AI 글은 텍스트로만 표시하고 생성된 HTML을 넣지 않는다. */}
        {content && <SummaryContent content={content} pageLink={pageLink} brief={brief} />}
      </div>
    </div>
    {pastOutline && <button type="button" className={styles.toOutline} onClick={() => outlineRef.current.scrollIntoView()}>목차</button>}
  </main>
}
