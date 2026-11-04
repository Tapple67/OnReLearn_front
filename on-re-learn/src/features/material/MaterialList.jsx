import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getMaterials } from './api/getMaterials.js'
import { getMaterialFileUrl } from './api/getMaterialFileUrl.js'
import { uploadMaterial } from './api/uploadMaterial.js'
import MaterialProcessingStatus from './MaterialProcessingStatus.jsx'
import LearningContentPanel from '../subject/LearningContentPanel.jsx'
import ActionsMenu from '../../shared/ActionsMenu.jsx'
import Modal from '../../shared/Modal.jsx'
import PanelDivider from '../../shared/PanelDivider.jsx'
import MaterialEditor from './MaterialEditor.jsx'
import MaterialDeleteButton from './MaterialDeleteButton.jsx'
import PendingMaterialDeletions from './PendingMaterialDeletions.jsx'

export default function MaterialList({ subjectId, sidebar }) {
  const [params, setParams] = useSearchParams()
  const [mobilePanel, setMobilePanel] = useState('materials')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [deletionNotice, setDeletionNotice] = useState(null)
  const [week, setWeek] = useState('1')
  const [title, setTitle] = useState('')
  const [file, setFile] = useState(null)
  const [uploadState, setUploadState] = useState({ status: 'idle' })
  const [fileLink, setFileLink] = useState({ status: 'idle' })
  const uploadAbort = useRef(null)
  const fileLinkAbort = useRef(null)
  const fileInput = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    // * 과목 선택이 바뀌면 이전 요청을 취소해 다른 과목의 자료가 섞이지 않게 한다.
    getMaterials(subjectId, controller.signal)
      .then((materials) => {
        if (!controller.signal.aborted) {
          setState(materials === null ? { status: 'unauthorized' } : { status: 'ready', materials })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
      })
    return () => controller.abort()
  }, [subjectId, revision])

  useEffect(() => () => uploadAbort.current?.abort(), [])

  // * 과목 전환 시 이전 발급 요청을 취소하고 해당 과목의 링크만 렌더링한다.
  useEffect(() => () => fileLinkAbort.current?.abort(), [subjectId])
  const currentFileLink = fileLink.subjectId === subjectId ? fileLink : { status: 'idle' }
  const selectedId = params.get('materialId') || state.materials?.[0]?.id
  const selected = state.materials?.find((item) => item.id === selectedId)

  async function prepareFileLink(materialId) {
    fileLinkAbort.current?.abort()
    const controller = new AbortController()
    fileLinkAbort.current = controller
    setFileLink({ status: 'pending', subjectId, materialId })
    try {
      const url = await getMaterialFileUrl(materialId, controller.signal)
      if (!controller.signal.aborted) setFileLink({ status: 'ready', subjectId, materialId, url })
    } catch (error) {
      if (!controller.signal.aborted) setFileLink({ status: 'error', subjectId, materialId, message: error.message })
    } finally {
      if (fileLinkAbort.current === controller) fileLinkAbort.current = null
    }
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (uploadState.status === 'pending') return
    if (!/^[1-9]\d*$/.test(week) || !title.trim() || title.trim().length > 255
      || !file || file.type !== 'application/pdf') {
      setUploadState({ status: 'error', message: '주차, 제목, PDF 파일을 확인해 주세요.' })
      return
    }
    const controller = new AbortController()
    uploadAbort.current = controller
    setUploadState({ status: 'pending' })
    try {
      await uploadMaterial({ subjectId, week, title: title.trim(), file }, controller.signal)
      if (!controller.signal.aborted) {
        setTitle('')
        setFile(null)
        if (fileInput.current) fileInput.current.value = ''
        setUploadState({ status: 'success' })
        setUploadOpen(false)
        setRevision((value) => value + 1)
      }
    } catch (error) {
      if (!controller.signal.aborted) setUploadState({ status: 'error', message: error.message })
    } finally {
      if (uploadAbort.current === controller) uploadAbort.current = null
    }
  }

  function deletionFinished(notice) {
    setDeletionNotice(notice)
    setRevision((value) => value + 1)
  }

  return <>
    <nav className="workspace-mobile-nav" aria-label="작업 영역">
      {[['subjects', '학기/과목'], ['materials', '자료'], ['content', '콘텐츠']].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={mobilePanel === id} onClick={() => setMobilePanel(id)}>{label}</button>)}
    </nav>
    <div className="workspace-columns" data-panel={mobilePanel}>
    <aside className="workspace-panel panel-subjects">{sidebar}</aside>
    <PanelDivider side="left" />
    <section className="workspace-panel panel-materials" aria-live="polite">
    <h2>자료</h2>
    <button type="button" className="legacy-file-add" onClick={() => fileInput.current?.click()}>자료 추가</button>
    <input ref={fileInput} type="file" accept="application/pdf" hidden
      onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) { setFile(chosen); setTitle(chosen.name.replace(/\.pdf$/i, '')); setUploadOpen(true) } }} />
    {deletionNotice && <p role={deletionNotice.failed ? 'alert' : 'status'}>{deletionNotice.message}</p>}
    {state.status === 'loading' && <p>자료를 불러오는 중입니다.</p>}
    {state.status === 'unauthorized' && <p>로그인이 필요합니다. <Link to="/login">로그인</Link></p>}
    {state.status === 'error' && <p role="alert" className="auth-error">{state.message}</p>}
    {state.status === 'ready' && (state.materials.length === 0
      ? <p>등록된 자료가 없습니다.</p>
      : <ul className="workspace-items">{state.materials.map((material) => <li key={material.id}>
        <button type="button" className="workspace-select material-title" aria-current={selected?.id === material.id ? 'page' : undefined}
          onClick={() => { const next = new URLSearchParams(params); next.set('materialId', material.id); setParams(next); setMobilePanel('content') }}>
          <strong>{material.title}</strong><small>{material.week}주차</small></button>
        <div className="legacy-row-actions">
        {' '}<Link to={`/record?${new URLSearchParams({ subjectId, materialId: material.id,
          ...(params.get('gradeId') ? { gradeId: params.get('gradeId') } : {}) })}`} aria-label={`${material.title} 학습 열기`}>학습</Link>
        <ActionsMenu label={`${material.title} 자료 작업 메뉴`}>
        {' '}<Link to={`/stats?${new URLSearchParams({ subjectId, materialId: material.id,
          ...(params.get('gradeId') ? { gradeId: params.get('gradeId') } : {}) })}`}>학습 통계 보기</Link>
        {' '}<MaterialEditor material={material} onSaved={() => setRevision((value) => value + 1)} />
        {' '}<MaterialDeleteButton materialId={material.id} title={material.title} onFinished={deletionFinished} />
        {' '}<MaterialProcessingStatus materialId={material.id} />
        {' '}<button type="button" disabled={currentFileLink.status === 'pending' && currentFileLink.materialId === material.id}
          onClick={() => prepareFileLink(material.id)}>
          {currentFileLink.status === 'pending' && currentFileLink.materialId === material.id ? '링크 준비 중...' : 'PDF 열기 링크 받기'}
        </button>
        {currentFileLink.materialId === material.id && currentFileLink.status === 'ready' &&
          <a href={currentFileLink.url} target="_blank" rel="noopener noreferrer">PDF 새 창에서 열기</a>}
        {currentFileLink.materialId === material.id && currentFileLink.status === 'error' &&
          <p role="alert" className="auth-error">{currentFileLink.message}</p>}
        </ActionsMenu></div>
      </li>)}</ul>)}
    <PendingMaterialDeletions compact revision={revision} onFinished={deletionFinished} />
    {state.status === 'ready' && uploadOpen && <Modal title="자료 추가" busy={uploadState.status === 'pending'} onClose={() => setUploadOpen(false)}><form onSubmit={handleUpload}>
      <h3>PDF 자료 추가</h3>
      <label htmlFor="material-week">주차</label>
      <input id="material-week" type="number" min="1" step="1" required value={week}
        onChange={(event) => setWeek(event.target.value)} />
      <label htmlFor="material-title">제목</label>
      <input id="material-title" type="text" maxLength="255" required value={title}
        onChange={(event) => setTitle(event.target.value)} />
      <label htmlFor="material-file">PDF 파일</label>
      <p>{file?.name}</p><input id="material-file" type="file" accept="application/pdf"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <button type="submit" disabled={uploadState.status === 'pending'}>
        {uploadState.status === 'pending' ? '업로드 중...' : '자료 추가'}
      </button>
      {uploadState.status === 'success' && <p role="status">자료를 추가했습니다.</p>}
      {uploadState.status === 'error' && <p role="alert" className="auth-error">{uploadState.message}</p>}
    </form></Modal>}
  </section>
  <PanelDivider side="right" />
  <section className="workspace-panel panel-content" aria-label="선택 자료 학습 콘텐츠">
    {selected ? <LearningContentPanel key={selected.id} material={selected} subjectId={subjectId} /> : <><h2>콘텐츠</h2>
      <div className="legacy-create-actions"><button disabled>요약 생성</button><button disabled>퀴즈 생성</button></div>
      <p className="workspace-empty">자료를 선택해 주세요.</p></>}
  </section></div></>
}
