import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { createSubject } from '../home/api/createSubject.js'
import { renameSubject, deleteSubject } from '../home/api/manageSubject.js'
import { getMaterials } from '../material/api/getMaterials.js'
import { getMaterialStats } from '../stats/api/getMaterialStats.js'
import ActionsMenu from '../../shared/ActionsMenu.jsx'
import Modal from '../../shared/Modal.jsx'

export default function SubjectSidebar({ workspace, onSelectGrade, onSelectSubject, onChanged }) {
  const [modal, setModal] = useState(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [remaining, setRemaining] = useState(3)
  const [stats, setStats] = useState(null)
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (modal?.mode !== 'delete') return undefined
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => clearInterval(timer)
  }, [modal])
  function open(mode, subject) { setModal({ mode, subject }); setName(subject?.name || ''); setError(''); setRemaining(3); setStats(null) }
  async function save(event) {
    event.preventDefault()
    if (busy || (modal.mode === 'delete' && remaining > 0)) return
    if (modal.mode !== 'delete' && (!name.trim() || name.trim().length > 50)) { setError('과목명은 1~50자여야 합니다.'); return }
    const controller = new AbortController(); request.current = controller; setBusy(true); setError('')
    try {
      if (modal.mode === 'add') await createSubject(workspace.selectedGradeId, name.trim(), controller.signal)
      else if (modal.mode === 'edit') await renameSubject(modal.subject.id, name.trim(), controller.signal)
      else await deleteSubject(modal.subject.id, controller.signal)
      if (!controller.signal.aborted) { setModal(null); onChanged() }
    } catch (cause) { if (!controller.signal.aborted) { setError(cause.message); if (cause.status === 503) onChanged() } }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  async function showStats(subject) {
    open('stats', subject); setBusy(true)
    const controller = new AbortController(); request.current = controller
    try {
      const materials = await getMaterials(subject.id, controller.signal)
      if (materials === null) throw new Error('로그인이 필요합니다.')
      const rows = await Promise.all(materials.map((material) => getMaterialStats(material.id, controller.signal)))
      if (!controller.signal.aborted) setStats(rows)
    } catch (cause) { if (!controller.signal.aborted) setError(cause.message) }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  const totals = stats?.reduce((sum, row) => ({ attempts: sum.attempts + row.summary.totalAttempts,
    questions: sum.questions + row.summary.totalQuestions, correct: sum.correct + row.summary.totalCorrect }), { attempts: 0, questions: 0, correct: 0 })
  return <>
    <h2>학기</h2><div className="legacy-grade-grid">{workspace.grades.map((grade) =>
      <button key={grade.id} type="button" aria-pressed={grade.id === workspace.selectedGradeId}
        onClick={() => onSelectGrade(grade.id)}>{grade.year}-{grade.term}</button>)}</div>
    <div className="legacy-panel-title"><h3>과목</h3><button type="button" disabled={!workspace.selectedGradeId} onClick={() => open('add')}>추가</button></div>
    <ul className="workspace-items legacy-subjects">{workspace.subjects.map((subject) => <li key={subject.id}>
      <button className="workspace-select" type="button" aria-current={subject.id === workspace.selectedSubjectId ? 'page' : undefined}
        onClick={() => onSelectSubject(subject.id)}>{subject.name}</button>
      <div className="legacy-row-actions"><button type="button" aria-label={`${subject.name} 과목 통계 보기`} onClick={() => showStats(subject)}>통계</button>
        <ActionsMenu label={`${subject.name} 과목 작업 메뉴`}><button type="button" onClick={() => open('edit', subject)}>수정</button>
          <button type="button" onClick={() => open('delete', subject)}>삭제</button></ActionsMenu></div>
    </li>)}</ul>
    {modal && <Modal title={modal.mode === 'stats' ? `${modal.subject.name} 과목 통계` : modal.mode === 'add' ? '과목 추가' : modal.mode === 'edit' ? '과목 수정' : '과목 삭제'}
      busy={busy} onClose={() => setModal(null)}>
      {modal.mode === 'stats' ? <>{busy && <p>통계를 불러오는 중입니다.</p>}{totals && <>
        <dl className="workspace-stat-list"><div><dt>완료 풀이</dt><dd>{totals.attempts}건</dd></div><div><dt>채점 문항</dt><dd>{totals.questions}개</dd></div><div><dt>정답률</dt><dd>{totals.questions ? Math.round(totals.correct / totals.questions * 100) : 0}%</dd></div></dl>
        {stats.length === 0 && <p>등록된 파일이 없습니다.</p>}
        <ul>{stats.map((row) => <li key={row.material.id}><Link to={`/stats?${new URLSearchParams({ subjectId: modal.subject.id, materialId: row.material.id })}`}>{row.material.title} 상세 통계</Link></li>)}</ul>
      </>}</> : <form onSubmit={save}>
        {modal.mode === 'delete' ? <p>“{modal.subject.name}” 과목의 PDF·자료·노트·요약·퀴즈·문항·진행 중/완료 풀이·답안이 모두 영구 삭제됩니다. 과거 자료 학습 달성 건수는 유지됩니다.</p>
          : <label>과목명<input autoFocus value={name} maxLength={50} disabled={busy} onChange={(event) => setName(event.target.value)} /></label>}
        <div className="workspace-actions"><button type="button" disabled={busy} onClick={() => setModal(null)}>취소</button>
          <button type="submit" className={modal.mode === 'delete' ? 'workspace-danger' : undefined} disabled={busy || (modal.mode === 'delete' && remaining > 0)}>{busy ? '처리 중…' : modal.mode === 'delete' ? remaining ? `삭제 확인 (${remaining}초)` : '영구 삭제 확인' : '저장'}</button></div>
      </form>}
      {error && <p role="alert">{error}</p>}
    </Modal>}
  </>
}
