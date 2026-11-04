import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getSubjectWorkspace } from '../subject/api/getSubjectWorkspace.js'
import { uploadMaterial } from '../material/api/uploadMaterial.js'
import { getMaterials } from '../material/api/getMaterials.js'
import { getMaterialFileUrl } from '../material/api/getMaterialFileUrl.js'
import PdfViewer from './PdfViewer.jsx'
import NoteEditor from './NoteEditor.jsx'
import { recordMaterialStudy } from './api/recordMaterialStudy.js'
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
  const [sidebarOpen, setSidebarOpen] = useState(true)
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

  return <main className="workspace-page">
    <WorkspaceHeader />
    <div className="workspace-columns workspace-record">
    {sidebarOpen && <><button className="legacy-drawer-backdrop" aria-label="자료함 닫기" onClick={() => setSidebarOpen(false)} />
    <aside className="workspace-panel legacy-record-drawer" aria-live="polite">
    <div className="legacy-sidebar-controls"><select aria-label="학기 선택" value={workspace?.selectedGradeId || ''}
      onChange={(event) => { setWorkspace(null); setParams({ gradeId: event.target.value }) }}>
      {workspace?.grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.year}-{grade.term}</option>)}</select>
      <button type="button" aria-label="사이드바 닫기" onClick={() => setSidebarOpen(false)}>&lt;</button></div>
    <div className="legacy-sidebar-controls"><select aria-label="과목 선택" value={subjectId}
      onChange={(event) => setParams({ gradeId: workspace.selectedGradeId, subjectId: event.target.value })}>
      {workspace?.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
      <label className="legacy-file-add">{uploading ? '업로드 중…' : '+ 파일 추가'}<input hidden type="file" accept="application/pdf" disabled={uploading || !subjectId} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label></div>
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
        }}>
          {item.week}주차 · {item.title}</button></li>)}</ul>
        {current.items.length === 0 && <p>등록된 자료가 없습니다.</p>}
        {materialId && !selected && <p role="alert">선택한 자료가 이 과목에 없거나 삭제되었습니다.</p>}
      </>}
    </>}
    <Link to={`/subject?${back}`}>과목으로 돌아가기</Link>
  </aside></>}
  {selected ? <RecordFile key={selected.id} material={selected} sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen((value) => !value)} onClose={() => navigate(`/subject?${back}`)} /> : <>
    <section className="workspace-panel panel-pdf"><div className="legacy-viewer-heading"><button onClick={() => setSidebarOpen((v) => !v)}>자료함</button><strong>수업파일</strong><Link to={`/subject?${back}`}>닫기</Link></div><p className="workspace-empty">목록에서 자료를 선택해 주세요.</p></section>
    <section className="workspace-panel panel-notes"><h2>사용자 기록</h2><p className="workspace-empty">PDF 페이지와 연결된 노트를 작성할 수 있습니다.</p></section>
  </>}
  </div></main>
}

function RecordFile({ material, sidebarOpen, onToggleSidebar, onClose }) {
  const [params] = useSearchParams()
  const [pages, setPages] = useState(0)
  const requested = Number(params.get('page') || 1)
  const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, pages || 1)
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const activityPending = useRef(false)
  const activityRecordedDay = useRef(null)
  const [activityError, setActivityError] = useState('')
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
  return <><section className="workspace-panel workspace-pdf panel-pdf">
    {state.status === 'loading' && <p>PDF 링크를 준비하고 있습니다.</p>}
    {state.status === 'error' && <p role="alert">{state.message}</p>}
    {state.status === 'ready' && <a href={state.url} target="_blank" rel="noopener noreferrer">PDF 새 창에서 열기</a>}
    {state.status === 'ready' && <PdfViewer key={state.url} url={state.url} onPagesLoaded={setPages}
      onPageRendered={recordRenderedPage} sidebarOpen={sidebarOpen} onToggleSidebar={onToggleSidebar} onClose={onClose} />}
    {activityError && <><p role="alert">{activityError}</p>
      <button type="button" onClick={recordRenderedPage}>활동 기록 다시 시도</button></>}
    <button type="button" disabled={state.status === 'loading'} onClick={() => {
      setState({ status: 'loading' }); setRevision((value) => value + 1)
    }}>PDF 링크 다시 받기</button>
  </section><aside className="workspace-panel panel-notes">
    {pages > 0 ? <NoteEditor key={`${material.id}:${page}`} materialId={material.id} page={page} />
      : <><h2>페이지 노트</h2><p className="workspace-empty">PDF가 준비되면 페이지별 노트를 작성할 수 있습니다.</p></>}
  </aside></>
}
