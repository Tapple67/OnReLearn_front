import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { fetchSystemHealth } from './shared/api/systemHealth.js'
import { getCurrentMember } from './features/auth/api/currentMember.js'
import RegisterPage from './features/auth/RegisterPage.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import AccountPage from './features/auth/AccountPage.jsx'
import HomePage from './features/home/HomePage.jsx'
import SubjectWorkspacePage from './features/subject/SubjectWorkspacePage.jsx'
import RecordPage from './features/record/RecordPage.jsx'
import QuizResultPage from './features/quiz/QuizResultPage.jsx'
import QuizTakePage from './features/quiz/QuizTakePage.jsx'
import MaterialStatsPage from './features/stats/MaterialStatsPage.jsx'
import SummaryPage from './features/summary/SummaryPage.jsx'
import './App.css'

// * 첫 화면은 인증 상태에 따라 홈이나 로그인으로 보낸다. 쿠키가 HTTP-only라 서버에 묻는다.
function StartPage() {
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getCurrentMember(controller.signal)
      .then((member) => { if (!controller.signal.aborted) setState({ status: 'ready', target: member ? '/home' : '/login' }) })
      .catch((error) => { if (!controller.signal.aborted) setState({ status: 'error', message: error.message }) })
    return () => controller.abort()
  }, [revision])
  if (state.status === 'ready') return <Navigate to={state.target} replace />
  return <main className="setup-card">
    <h1>On Re:Learn</h1>
    {state.status === 'loading' ? <p role="status">로그인 상태를 확인하고 있습니다.</p> : <>
      <p role="alert">{state.message}</p>
      <button type="button" onClick={() => { setState({ status: 'loading' }); setRevision((value) => value + 1) }}>다시 확인</button>
    </>}
  </main>
}

function ConnectionPage() {
  const [state, setState] = useState({ status: 'idle', message: '연결 확인 버튼을 눌러 주세요.' })
  const pendingRequest = useRef(null)
  useEffect(() => () => pendingRequest.current?.abort(), [])

  async function checkConnection() {
    pendingRequest.current?.abort()
    const controller = new AbortController()
    pendingRequest.current = controller
    setState({ status: 'loading', message: '연결을 확인하고 있습니다.' })
    try {
      await fetchSystemHealth(controller.signal)
      if (!controller.signal.aborted) {
        setState({ status: 'success', message: 'React → Spring Boot → MySQL 연결이 정상입니다.' })
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setState({ status: 'error', message: error instanceof Error ? error.message : '연결을 확인하지 못했습니다.' })
      }
    }
  }

  return (
    <main className="setup-card">
      <p className="eyebrow">ON RE:LEARN · 개발 환경</p>
      <h1>학습을 위한 첫 연결</h1>
      <p>환경 구성 단계입니다. 학습 기능은 이후 도메인별로 연결합니다.</p>
      <button onClick={checkConnection} disabled={state.status === 'loading'}>
        {state.status === 'loading' ? '확인 중…' : '연결 확인'}
      </button>
      <p role="status" aria-live="polite" className={'connection ' + state.status}>{state.message}</p>
      <Link to="/register">회원가입</Link>
    </main>
  )
}

function NotFound() {
  return (
    <main className="setup-card">
      <h1>페이지를 찾지 못했습니다.</h1>
      <Link to="/">처음 화면으로 이동</Link>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StartPage />} />
      <Route path="/connection" element={<ConnectionPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/subject" element={<SubjectWorkspacePage />} />
      <Route path="/record" element={<RecordPage />} />
      <Route path="/quiz/take" element={<QuizTakePage />} />
      <Route path="/quiz/result" element={<QuizResultPage />} />
      <Route path="/stats" element={<MaterialStatsPage />} />
      <Route path="/summary" element={<SummaryPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
