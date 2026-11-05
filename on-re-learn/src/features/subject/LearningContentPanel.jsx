import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { getSummary } from '../summary/api/summaries.js'
import { getSummaryTopics, formatTopicChip } from '../summary/summaryContent.js'
import { getQuizSets, generateQuizSet, renameQuizSet, deleteQuizSet } from '../quiz/api/quizSets.js'
import { defaultQuizCounts, parseQuizCounts } from '../quiz/quizSpecForm.js'
import { isQuizFinished } from '../quiz/quizSheet.js'
import ActionsMenu from '../../shared/ActionsMenu.jsx'
import Modal from '../../shared/Modal.jsx'

export default function LearningContentPanel({ material, subjectId }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const gradeId = params.get('gradeId')
  const summaryUrl = `/summary?${new URLSearchParams({ materialId: material.id, subjectId, ...(gradeId ? { gradeId } : {}) })}`
  const [data, setData] = useState({ status: 'loading', summary: null, quizzes: [] })
  const [revision, setRevision] = useState(0)
  const [filter, setFilter] = useState('all')
  const [order, setOrder] = useState('latest')
  const [modal, setModal] = useState(null)
  const [title, setTitle] = useState('')
  const [counts, setCounts] = useState({ mcqCount: '2', tfCount: '1', shortCount: '0' })
  const [stage, setStage] = useState('preparing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(null)
  useEffect(() => {
    const controller = new AbortController(); active.current = controller
    Promise.all([getSummary(material.id, controller.signal), getQuizSets(material.id, controller.signal)])
      .then(([summary, quizzes]) => { if (!controller.signal.aborted) setData({ status: 'ready', summary, quizzes }) })
      .catch((cause) => { if (!controller.signal.aborted) setData((previous) => ({ ...previous, status: 'error', error: cause.message })) })
      .finally(() => { if (active.current === controller) active.current = null })
    return () => { controller.abort(); active.current?.abort() }
  }, [material.id, revision])

  async function run(work) {
    if (active.current || busy) return
    const controller = new AbortController(); active.current = controller; setBusy(true); setError('')
    let committed = false
    try {
      await work(controller.signal); committed = true
      if (!controller.signal.aborted) setModal(null)
      const [summary, quizzes] = await Promise.all([getSummary(material.id, controller.signal), getQuizSets(material.id, controller.signal)])
      if (!controller.signal.aborted) setData({ status: 'ready', summary, quizzes })
    } catch (cause) { if (!controller.signal.aborted) setError(committed ? '변경은 완료됐지만 목록을 갱신하지 못했습니다. 다시 조회해 주세요.' : cause.message) }
    finally { if (active.current === controller) active.current = null; if (!controller.signal.aborted) setBusy(false) }
  }
  function generate(event) {
    event.preventDefault()
    try { const spec = parseQuizCounts(counts); setStage('preparing'); void run((signal) => generateQuizSet(material.id, { spec, signal, onEvent: event => { if (!signal.aborted && event.type === 'stage') setStage(event.value) } })) }
    catch (cause) { setError(cause.message) }
  }
  // * 생성은 요약 페이지에서 시작한다. 이동 상태로 넘겨 새로고침으로 다시 생성되지 않게 한다.
  const summarize = () => navigate(summaryUrl, { state: { generate: true } })
  const ready = data.status === 'ready' && !busy
  const quizzes = [...data.quizzes].sort((a, b) => (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * (order === 'latest' ? -1 : 1))
  return <>
    <h2>콘텐츠</h2>
    <div className="legacy-create-actions"><button type="button" disabled={!ready} onClick={summarize}>{busy ? '처리 중…' : data.summary ? '요약 갱신' : '요약 생성'}</button>
      <button type="button" disabled={!ready} onClick={() => { setModal({ mode: 'generate' }); setError('') }}>퀴즈 생성</button></div>
    <div className="legacy-content-toolbar"><div className="workspace-tabs" role="group" aria-label="콘텐츠 유형 필터">
      {[['all', '전체'], ['summary', '요약본'], ['quiz', '퀴즈']].map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div>
      <select aria-label="콘텐츠 정렬 기준" value={order} onChange={(event) => setOrder(event.target.value)}><option value="latest">최신순</option><option value="oldest">오래된순</option></select></div>
    {data.status === 'loading' && <p>콘텐츠를 불러오는 중입니다.</p>}
    {(data.error || error) && <p role="alert">{error || data.error}</p>}
    {data.status === 'error' || error ? <button type="button" disabled={busy} onClick={() => { setError(''); setRevision((v) => v + 1) }}>목록 다시 조회</button> : null}
    {filter !== 'quiz' && data.summary && <article className="legacy-content-card"><h3>{material.title} 요약</h3>
      <p className="legacy-card-meta">{getSummaryTopics(data.summary.content).map(formatTopicChip).join(', ')}</p>
      <div className="workspace-actions"><Link to={summaryUrl}>열람</Link></div></article>}
    {filter !== 'summary' && quizzes.map((quiz) => <article className="legacy-content-card" key={quiz.id}>
      {quiz.grounded === false && <p>원문 검증 강화 전 생성본입니다. 새 퀴즈를 생성해 주세요.</p>}<h3>{quiz.title || '제목 없는 퀴즈'}</h3>
      <ActionsMenu label={`${quiz.title || '퀴즈'} 작업 메뉴`} closeOnSelect><button type="button" disabled={busy} onClick={() => { setTitle(quiz.title || ''); setError(''); setModal({ mode: 'edit', quiz }) }}>수정</button>
        <button type="button" disabled={busy} onClick={() => { setError(''); setModal({ mode: 'delete', quiz }) }}>삭제</button></ActionsMenu>
      <p className="legacy-card-meta">{quiz.itemCount}문항, {quiz.latestAttempt ? quiz.latestAttempt.status === 'IN_PROGRESS' ? '풀이 중' : quiz.latestAttempt.score === null ? '제출 완료' : `완료 ${quiz.latestAttempt.score}점` : '미풀이'}, <time dateTime={quiz.createdAt}>{new Date(quiz.createdAt).toLocaleDateString('ko-KR')}</time></p>
      {/* * 서버는 제출한 퀴즈를 다시 풀게 하지 않으므로 완료한 퀴즈에는 결과만 둔다. */}
      <div className="workspace-actions">{isQuizFinished(quiz.latestAttempt)
        ? <Link to={`/quiz/result?${new URLSearchParams({ attemptId: quiz.latestAttempt.id })}`}>결과</Link>
        : <><Link to={`/quiz/take?${new URLSearchParams({ quizSetId: quiz.id })}`}>풀기</Link>
          <button type="button" disabled>결과</button></>}</div>
    </article>)}
    {ready && ((filter === 'summary' && !data.summary) || (filter === 'quiz' && !quizzes.length) || (filter === 'all' && !data.summary && !quizzes.length)) && <p className="workspace-empty">요약이나 퀴즈를 생성하면 여기에 표시됩니다.</p>}
    {modal && <Modal title={modal.mode === 'generate' ? '퀴즈 생성' : modal.mode === 'edit' ? '퀴즈 수정' : '퀴즈 삭제'} busy={busy} onClose={() => { setModal(null); setError('') }}>
      {modal.mode === 'generate' && <p>PDF를 바탕으로 개념의 차이와 적용을 묻습니다.</p>}
      {modal.mode === 'generate' && <form onSubmit={generate}><fieldset disabled={busy}><legend>문항 수</legend><button type="button" onClick={() => setCounts({ mcqCount: '2', tfCount: '1', shortCount: '0' })}>빠르게 3문항</button><button type="button" onClick={() => setCounts({ ...defaultQuizCounts })}>기본 10문항</button>
        {Object.entries({ mcqCount: '객관식', tfCount: 'OX', shortCount: '단답형' }).map(([key, label]) => <label key={key}>{label}<input inputMode="numeric" value={counts[key]} onChange={(event) => setCounts((old) => ({ ...old, [key]: event.target.value }))} /></label>)}
        </fieldset><button type="submit" disabled={busy}>{busy ? '생성 중…' : '생성'}</button></form>}
      {modal.mode === 'edit' && <form onSubmit={(event) => { event.preventDefault(); void run((signal) => renameQuizSet(modal.quiz.id, title, signal)) }}><label>제목<input value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} /></label><button disabled={busy} type="submit">저장</button></form>}
      {modal.mode === 'delete' && <><p>이 퀴즈의 문항·진행 중/완료 풀이·답안을 영구 삭제하고 통계에서 제외합니다.</p><button type="button" className="workspace-danger" disabled={busy} onClick={() => run((signal) => deleteQuizSet(modal.quiz.id, signal))}>삭제 확인</button></>}
      {modal.mode === 'generate' && busy && <p role="status">{({preparing:'자료 준비 중',generating:'문항 생성 중',validating:'문항 형식·개수 확인 중',grounding:'원문 근거 확인 중',reviewing:'문항 검수 중',saving:'퀴즈 저장 중'})[stage] || '생성 중'}</p>}
      {error && <p role="alert">{error}</p>}
    </Modal>}
  </>
}
