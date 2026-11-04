import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getSubjectWorkspace } from './api/getSubjectWorkspace.js'
import MaterialList from '../material/MaterialList.jsx'
import WorkspaceHeader from '../../shared/WorkspaceHeader.jsx'
import SubjectSidebar from './SubjectSidebar.jsx'
import PanelDivider from '../../shared/PanelDivider.jsx'
import '../auth/auth.css'

export default function SubjectWorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  // * 자료 선택은 과목 조회를 재시작하지 않아 업로드·콘텐츠 작업 상태를 유지한다.
  const query = new URLSearchParams([...searchParams].filter(([key]) => key === 'gradeId' || key === 'subjectId')).toString()
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    // * URL의 학기·과목 선택이 바뀌거나 새로고침되면 서버 소유권 검증을 다시 거친다.
    getSubjectWorkspace(query, controller.signal)
      .then((workspace) => {
        if (!controller.signal.aborted) {
          setState(workspace ? { status: 'ready', workspace } : { status: 'unauthorized' })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
      })
    return () => controller.abort()
  }, [query, revision])

  const workspace = state.workspace
  const selectedSubject = workspace?.subjects.find((subject) => subject.id === workspace.selectedSubjectId)

  const sidebar = state.status === 'ready' && <SubjectSidebar workspace={workspace}
    onSelectGrade={(gradeId) => { setState({ status: 'loading' }); setSearchParams({ gradeId }) }}
    onSelectSubject={(subjectId) => { setState({ status: 'loading' }); setSearchParams({ gradeId: workspace.selectedGradeId, subjectId }) }}
    onChanged={() => setRevision((value) => value + 1)} />
  return <main className="workspace-page">
    <WorkspaceHeader title="과목 학습" />
    <div aria-live="polite">
      {state.status === 'loading' && <p>과목을 불러오고 있습니다.</p>}
      {state.status === 'unauthorized' && <>
        <p>로그인이 필요합니다.</p>
        <Link to="/login">로그인으로 이동</Link>
      </>}
      {state.status === 'error' && <p role="alert" className="auth-error">{state.message}</p>}
      {state.status === 'ready' && !selectedSubject && <div className="workspace-columns"><aside className="workspace-panel panel-subjects">{sidebar}</aside><PanelDivider side="left" />
        <section className="workspace-panel"><h2>자료</h2><p className="workspace-empty">과목을 선택해 주세요.</p></section>
        <PanelDivider side="right" /><section className="workspace-panel"><h2>컨텐츠</h2><p className="workspace-empty">자료의 요약과 퀴즈가 여기에 표시됩니다.</p></section></div>}
      {state.status === 'ready' && selectedSubject && <MaterialList key={selectedSubject.id}
        subjectId={selectedSubject.id} subjectName={selectedSubject.name} sidebar={sidebar} />}
    </div>
  </main>
}
