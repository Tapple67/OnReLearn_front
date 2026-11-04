import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getHome } from './api/getHome.js'
import { changeCurrentGrade } from './api/changeCurrentGrade.js'
import RecentMaterialStudy from '../profile/RecentMaterialStudy.jsx'
import RecentQuiz from './RecentQuiz.jsx'
import PendingMaterialDeletions from '../material/PendingMaterialDeletions.jsx'
import WorkspaceHeader from '../../shared/WorkspaceHeader.jsx'
import Modal from '../../shared/Modal.jsx'

export default function HomePage() {
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [recentRevision, setRecentRevision] = useState(0)
  const [modal, setModal] = useState(false)
  const [grade, setGrade] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    getHome(controller.signal).then((home) => {
      if (!controller.signal.aborted) setState(home ? { status: 'ready', home } : { status: 'unauthorized' })
    }).catch((cause) => { if (!controller.signal.aborted) setState({ status: 'error', message: cause.message }) })
    return () => { controller.abort(); pending.current?.abort() }
  }, [revision])
  async function change(event) {
    event.preventDefault()
    if (busy || !grade) return
    const controller = new AbortController(); pending.current = controller; setBusy(true); setError('')
    try {
      await changeCurrentGrade(grade, controller.signal)
      const home = await getHome(controller.signal)
      if (!controller.signal.aborted) { setState(home ? { status: 'ready', home } : { status: 'unauthorized' }); setModal(false) }
    } catch (cause) { if (!controller.signal.aborted) setError(cause.message) }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  const home = state.home
  return <main className="workspace-page"><WorkspaceHeader />
    <div className="legacy-home-container"><header className="legacy-home-heading"><h1>학습 홈</h1><p>현재 학기를 중심으로 학습 흐름을 관리해 보세요.</p></header>
      {state.status === 'loading' && <p>현재 학기를 확인하고 있습니다.</p>}
      {state.status === 'error' && <><p role="alert">{state.message}</p><button onClick={() => setRevision((v) => v + 1)}>다시 조회</button></>}
      {state.status === 'unauthorized' && <Link to="/login">로그인이 필요합니다.</Link>}
      {home && <div className="legacy-home-dashboard"><div className="legacy-home-spacer" aria-hidden="true" />
        <section className="workspace-panel legacy-current-grade"><div className="legacy-panel-title"><h2>{home.currentGrade ? `현재 학기: ${home.currentGrade.year}년 ${home.currentGrade.term}학기` : '현재 학기 없음'}</h2>
          <div className="workspace-actions"><button type="button" onClick={() => { setGrade(home.currentGrade?.id || home.grades[0]?.id || ''); setError(''); setModal(true) }}>학기 변경</button>
            {home.currentGrade && <Link to={`/subject?gradeId=${encodeURIComponent(home.currentGrade.id)}`}>과목 관리</Link>}</div></div>
          {home.currentGrade?.subjects.length ? <ul className="legacy-home-subjects">{home.currentGrade.subjects.map((subject) => <li key={subject.id}><Link to={`/subject?${new URLSearchParams({gradeId:home.currentGrade.id,subjectId:subject.id})}`}>{subject.name}</Link></li>)}</ul>
            : <p>등록된 과목이 없습니다. 과목을 추가해 보세요.</p>}
          <PendingMaterialDeletions compact />
        </section>
        <aside className="workspace-panel legacy-recent"><h2>최근 활동</h2>
          {/* * 키를 바꿔 다시 마운트하면 두 목록이 함께 다시 조회된다. */}
          <RecentMaterialStudy key={`study-${recentRevision}`} limit={5} compact /><RecentQuiz key={`quiz-${recentRevision}`} />
          <button type="button" className="legacy-recent-refresh" onClick={() => setRecentRevision((value) => value + 1)}>최근 활동 새로고침</button></aside>
      </div>}
    </div>
    {modal && <Modal title="현재 학기 변경" busy={busy} onClose={() => setModal(false)}><form onSubmit={change}><label>학기 선택<select value={grade} disabled={busy} onChange={(event) => setGrade(event.target.value)}>{home.grades.map((item) => <option key={item.id} value={item.id}>{item.year}-{item.term}</option>)}</select></label>
      {error && <p role="alert">{error}</p>}<button type="submit" disabled={busy || !grade}>{busy ? '변경 중…' : '변경'}</button></form></Modal>}
  </main>
}
