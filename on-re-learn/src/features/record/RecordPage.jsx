import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getSubjectWorkspace } from '../subject/api/getSubjectWorkspace.js'
import { uploadMaterial } from '../material/api/uploadMaterial.js'
import { getMaterials } from '../material/api/getMaterials.js'
import { getMaterialFileUrl } from '../material/api/getMaterialFileUrl.js'
import PdfViewer from './PdfViewer.jsx'
import NoteEditor from './NoteEditor.jsx'
import { getNotePages } from './api/notes.js'
import { recordMaterialStudy } from './api/recordMaterialStudy.js'
import { pageStepFromKey, withMemoPage } from './recordPages.js'
import ActionsMenu from '../../shared/ActionsMenu.jsx'
import WorkspaceHeader from '../../shared/WorkspaceHeader.jsx'
import '../auth/auth.css'

export default function RecordPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [workspace, setWorkspace] = useState(null)
  const [navigationError, setNavigationError] = useState('')
  const subjectId = params.get('subjectId') || workspace?.selectedSubjectId || workspace?.subjects[0]?.id || ''
  const materialId = params.get('materialId') || ''
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const uploadRequest = useRef(null)
  const navigationQuery = new URLSearchParams([...params].filter(([key]) => key === 'gradeId' || key === 'subjectId')).toString()
  useEffect(() => {
    const controller = new AbortController()
    getSubjectWorkspace(navigationQuery, controller.signal).then((value) => { if (!controller.signal.aborted) { setWorkspace(value); setNavigationError(value ? '' : '로그인이 필요합니다.') } })
      .catch((cause) => { if (!controller.signal.aborted) setNavigationError(cause.message) })
    return () => { controller.abort(); uploadRequest.current?.abort() }
  }, [navigationQuery])
  async function upload(file) {
    if (!file || uploading || !subjectId) return
    if (file.type !== 'application/pdf') { setNavigationError('PDF 파일을 선택해 주세요.'); return }
    const controller = new AbortController(); uploadRequest.current = controller; setUploading(true); setNavigationError('')
    try {
      const result = await uploadMaterial({ subjectId, week: 1, title: file.name.replace(/\.pdf$/i, '').slice(0, 255) || '새 자료', file }, controller.signal)
      if (!controller.signal.aborted) { setRevision((v) => v + 1); const next = new URLSearchParams(params); next.set('materialId', result.id); next.set('subjectId', subjectId); next.set('page', '1'); setParams(next) }
    } catch (cause) { if (!controller.signal.aborted) setNavigationError(cause.message) }
    finally { setUploading(false) }
  }
  useEffect(() => {
    if (!subjectId) return
    const controller = new AbortController()
    getMaterials(subjectId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setState({ subjectId, status: items === null ? 'unauthorized' : 'ready', items })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ subjectId, status: 'error', message: error.message })
      })
    return () => controller.abort()
  }, [subjectId, revision])
  // ! 이전 과목의 응답으로 새 URL의 자료를 표시하지 않는다.
  const current = state.subjectId === subjectId ? state : { status: 'loading' }
  const selected = current.items?.find((item) => item.id === (materialId || current.items?.[0]?.id))
  const back = new URLSearchParams()
  if (subjectId) back.set('subjectId', subjectId)
  if (params.get('gradeId')) back.set('gradeId', params.get('gradeId'))
  const close = () => navigate(`/subject?${back}`)
  const toggleDrawer = () => setSidebarOpen((value) => !value)
  // * PDF를 먼저 보여 준다. 다만 자료가 없거나 오류 안내가 필요하면 자료함에서 바로 보이게 연다.
  const needsDrawer = !selected && (Boolean(navigationError) || Boolean(workspace && (!subjectId || current.status !== 'loading')))
  const drawerOpen = sidebarOpen || needsDrawer

  return <main className="workspace-page">
    <WorkspaceHeader />
    {drawerOpen && <><button className="legacy-drawer-backdrop" aria-label="자료함 닫기" onClick={() => setSidebarOpen(false)} />
    <aside className="workspace-panel legacy-record-drawer" aria-live="polite">
    <div className="legacy-drawer-head"><h2>자료함</h2>
      <button type="button" aria-label="사이드바 닫기" onClick={() => setSidebarOpen(false)}>닫기</button></div>
    <div className="legacy-sidebar-controls"><select aria-label="학기 선택" value={workspace?.selectedGradeId || ''}
      onChange={(event) => { setWorkspace(null); setParams({ gradeId: event.target.value }) }}>
      {workspace?.grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.year}-{grade.term}</option>)}</select>
      <select aria-label="과목 선택" value={subjectId}
      onChange={(event) => setParams({ gradeId: workspace.selectedGradeId, subjectId: event.target.value })}>
      {workspace?.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
      <label className="legacy-file-add">{uploading ? '업로드 중…' : '+ 자료 추가'}<input hidden type="file" accept="application/pdf" disabled={uploading || !subjectId} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label></div>
    {navigationError && <p role="alert">{navigationError}</p>}
    {!subjectId ? <p role="alert">과목 화면에서 자료를 선택해 주세요.</p> : <>
      {current.status === 'loading' && <p>자료를 불러오는 중입니다.</p>}
      {current.status === 'unauthorized' && <p>로그인이 필요합니다. <Link to="/login">로그인</Link></p>}
      {current.status === 'error' && <><p role="alert">{current.message}</p>
        <button onClick={() => setRevision((value) => value + 1)}>다시 불러오기</button></>}
      {current.status === 'ready' && <>
        <ul className="workspace-items">{current.items.map((item) => <li key={item.id}>
        <button type="button" className="workspace-select" aria-current={selected?.id === item.id ? 'page' : undefined} onClick={() => {
          const next = new URLSearchParams(params)
          next.set('materialId', item.id)
          next.set('page', '1')
          setParams(next)
          setSidebarOpen(false)
        }}>
          {item.week}주차 · {item.title}</button></li>)}</ul>
        {current.items.length === 0 && <p>등록된 자료가 없습니다.</p>}
        {materialId && !selected && <p role="alert">선택한 자료가 이 과목에 없거나 삭제되었습니다.</p>}
      </>}
    </>}
    <Link to={`/subject?${back}`}>과목으로 돌아가기</Link>
  </aside></>}
  {selected ? <RecordFile key={selected.id} material={selected} subjectName={workspace?.subjects.find((subject) => subject.id === subjectId)?.name}
    drawerOpen={drawerOpen} onToggleDrawer={toggleDrawer} onClose={close} /> : <div className="record-shell">
    <Toolbar title="자료" drawerOpen={drawerOpen} onToggleDrawer={toggleDrawer} onClose={close} />
    <div className="workspace-columns workspace-record"><div className="record-page-rail" aria-hidden="true" />
      <section className="workspace-panel panel-pdf"><p className="workspace-empty">목록에서 자료를 선택해 주세요.</p></section>
      <section className="workspace-panel panel-notes"><p className="workspace-empty">PDF 페이지와 연결된 메모를 작성할 수 있습니다.</p></section></div>
  </div>}
  </main>
}

function Toolbar({ title, subtitle, drawerOpen, onToggleDrawer, onClose, children }) {
  return <section className="record-toolbar" aria-label="자료와 PDF 도구">
    <button type="button" aria-expanded={drawerOpen} onClick={onToggleDrawer}>자료함</button>
    <div className="record-toolbar-title">{subtitle && <small>{subtitle}</small>}<strong>{title}</strong></div>
    <div className="record-toolbar-actions">{children}<button type="button" onClick={onClose}>닫기</button></div>
  </section>
}

const MIN_ZOOM = .2
const MAX_ZOOM = 3

function RecordFile({ material, subjectName, drawerOpen, onToggleDrawer, onClose }) {
  const [params, setParams] = useSearchParams()
  const [pages, setPages] = useState(0)
  const requested = Number(params.get('page') || 1)
  const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, pages || 1)
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [mobilePanel, setMobilePanel] = useState('pdf')
  const [zoom, setZoom] = useState(null)
  const [pageWidth, setPageWidth] = useState(0)
  const [availableWidth, setAvailableWidth] = useState(0)
  const [memoPages, setMemoPages] = useState([])
  const [memoPagesError, setMemoPagesError] = useState(false)
  const activityPending = useRef(false)
  const activityRecordedDay = useRef(null)
  const [activityError, setActivityError] = useState('')
  const pdfPanel = useRef(null)
  const pdfBody = useRef(null)
  const rail = useRef(null)
  async function recordRenderedPage() {
    // * A page rendered on a new Seoul date is a new study day, even in an open viewer.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    if (activityPending.current || activityRecordedDay.current === today) return
    activityPending.current = true
    try {
      await recordMaterialStudy(material.id)
      activityRecordedDay.current = today
      setActivityError('')
    } catch {
      setActivityError('학습 활동을 기록하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      activityPending.current = false
    }
  }
  useEffect(() => {
    const controller = new AbortController()
    // * 자료 선택·재발급마다 소유권을 재검사한다. 서명 URL은 메모리에서만 사용한다.
    getMaterialFileUrl(material.id, controller.signal)
      .then((url) => { if (!controller.signal.aborted) setState({ status: 'ready', url }) })
      .catch((error) => { if (!controller.signal.aborted) setState({ status: 'error', message: error.message }) })
    return () => controller.abort()
  }, [material.id, revision])
  useEffect(() => {
    const controller = new AbortController()
    getNotePages(material.id, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setMemoPages(value) })
      .catch(() => { if (!controller.signal.aborted) setMemoPagesError(true) })
    return () => controller.abort()
  }, [material.id])
  const goTo = useCallback((next) => {
    if (!pages || next < 1 || next > pages) return
    const query = new URLSearchParams(params)
    query.set('page', String(next))
    setParams(query)
  }, [pages, params, setParams])
  useEffect(() => {
    function onKeyDown(event) {
      const step = pageStepFromKey(event)
      if (!step) return
      event.preventDefault()
      goTo(page + step)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goTo, page])
  useEffect(() => {
    if (pdfPanel.current) pdfPanel.current.scrollTop = 0
    rail.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest' })
  }, [page, pages])
  useEffect(() => {
    const body = pdfBody.current
    if (!body) return undefined
    // * 모바일 메모 탭에서 PDF 칸이 숨겨지면 폭이 0이 되므로 마지막 폭을 유지한다.
    const observer = new ResizeObserver(([entry]) => { if (entry.contentRect.width > 0) setAvailableWidth(Math.floor(entry.contentRect.width)) })
    observer.observe(body)
    return () => observer.disconnect()
  }, [])
  const saved = useCallback((savedPage, content) => setMemoPages((value) => withMemoPage(value, savedPage, content)), [])
  const zoomValue = zoom ?? (pageWidth && availableWidth ? availableWidth / pageWidth : 1)
  const changeZoom = (delta) => setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((zoomValue + delta).toFixed(1)))))
  const pager = <>
    <button type="button" disabled={!pages || page <= 1} onClick={() => goTo(page - 1)}>이전</button>
    <span>{pages ? <><strong>{page}</strong> / {pages}쪽</> : '페이지 확인 중'}</span>
    <button type="button" disabled={!pages || page >= pages} onClick={() => goTo(page + 1)}>다음</button>
  </>

  return <div className="record-shell">
    <Toolbar title={material.title} subtitle={[subjectName, `${material.week}주차`].filter(Boolean).join(' ')}
      drawerOpen={drawerOpen} onToggleDrawer={onToggleDrawer} onClose={onClose}>
      <button type="button" aria-label="PDF 축소" disabled={zoomValue <= MIN_ZOOM} onClick={() => changeZoom(-.2)}>−</button>
      <span className="record-zoom">{Math.round(zoomValue * 100)}%</span>
      <button type="button" aria-label="PDF 확대" disabled={zoomValue >= MAX_ZOOM} onClick={() => changeZoom(.2)}>+</button>
      <button type="button" disabled={zoom === null} onClick={() => setZoom(null)}>폭 맞춤</button>
      <ActionsMenu label="PDF 작업 메뉴">
        {state.status === 'ready' && <a href={state.url} target="_blank" rel="noopener noreferrer">PDF 새 창에서 열기</a>}
        <button type="button" disabled={state.status === 'loading'} onClick={() => {
          setState({ status: 'loading' }); setRevision((value) => value + 1)
        }}>PDF 링크 다시 받기</button>
      </ActionsMenu>
    </Toolbar>
    <nav className="workspace-mobile-nav" aria-label="보기 전환">
      {[['pdf', 'PDF'], ['notes', '메모']].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={mobilePanel === id} onClick={() => setMobilePanel(id)}>{label}</button>)}
    </nav>
    <div className="workspace-columns workspace-record" data-panel={mobilePanel}>
      <nav ref={rail} className="record-page-rail" aria-label="페이지 목록">
        {Array.from({ length: pages }, (_, index) => index + 1).map((number) => {
          const hasMemo = memoPages.includes(number)
          return <button key={number} type="button" aria-current={number === page ? 'page' : undefined}
            aria-label={`${number}쪽${hasMemo ? ', 메모 있음' : ''}`} onClick={() => goTo(number)}>
            <span>{number}</span>{hasMemo && <span className="record-page-memo" aria-hidden="true">메모</span>}
          </button>
        })}
      </nav>
      <section ref={pdfPanel} className="workspace-panel workspace-pdf panel-pdf">
        <div ref={pdfBody} className="record-pdf-body">
          {state.status === 'loading' && <p>PDF 링크를 준비하고 있습니다.</p>}
          {state.status === 'error' && <><p role="alert">{state.message}</p>
            <button type="button" onClick={() => { setState({ status: 'loading' }); setRevision((value) => value + 1) }}>PDF 링크 다시 받기</button></>}
          {state.status === 'ready' && <PdfViewer key={state.url} url={state.url} page={page} zoom={zoom} width={availableWidth}
            onPagesLoaded={setPages} onPageLoaded={(loaded) => setPageWidth(loaded.originalWidth)} onPageRendered={recordRenderedPage} />}
          {activityError && <><p role="alert">{activityError}</p>
            <button type="button" onClick={recordRenderedPage}>활동 기록 다시 시도</button></>}
        </div>
      </section>
      <aside className="workspace-panel panel-notes">
        {pages > 0 ? <NoteEditor key={`${material.id}:${page}`} materialId={material.id} page={page} onSaved={saved} />
          : <p className="workspace-empty">PDF가 준비되면 페이지별 메모를 작성할 수 있습니다.</p>}
        {memoPagesError && <p role="alert">메모가 있는 페이지를 표시하지 못했습니다.</p>}
      </aside>
    </div>
    <div className="record-pager">{pager}</div>
  </div>
}
