import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getCurrentMember } from './api/currentMember.js'
import { logoutAccount } from './api/logoutAccount.js'
import GoalSettings from '../goal/GoalSettings.jsx'
import MyPageQuizOverview from '../profile/MyPageQuizOverview.jsx'
import RecentMaterialStudy from '../profile/RecentMaterialStudy.jsx'
import './auth.css'

export default function AccountPage() {
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading' })
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const pendingLogout = useRef(null)

  useEffect(() => {
    // * 새로고침 때도 서버에서 쿠키 인증을 다시 확인하고 언마운트 시 요청을 취소한다.
    const controller = new AbortController()
    getCurrentMember(controller.signal)
      .then((member) => {
        if (!controller.signal.aborted) setState(member ? { status: 'ready', member } : { status: 'unauthorized' })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
      })
    return () => {
      controller.abort()
      pendingLogout.current?.abort()
    }
  }, [])

  async function handleLogout() {
    // * 서버가 인증·CSRF 쿠키를 지운 뒤에만 로그인 화면으로 이동한다.
    if (loggingOut) return
    setLogoutError('')
    const controller = new AbortController()
    pendingLogout.current = controller
    setLoggingOut(true)
    try {
      await logoutAccount(controller.signal)
      if (!controller.signal.aborted) navigate('/login', { replace: true })
    } catch (error) {
      if (!controller.signal.aborted) setLogoutError(error instanceof Error ? error.message : '로그아웃에 실패했습니다.')
    } finally {
      if (!controller.signal.aborted) setLoggingOut(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-account" aria-live="polite">
        <p className="auth-eyebrow">ON RE:LEARN</p>
        {state.status === 'loading' && <p>로그인 상태를 확인하고 있습니다.</p>}
        {state.status === 'ready' && <>
          <h1>내 계정</h1>
          <p>{state.member.email} 계정으로 로그인했습니다.</p>
          <p>현재 학기와 과목은 학습 홈에서 확인할 수 있습니다.</p>
          <p><Link to="/home">학습 홈으로 이동</Link></p>
          <GoalSettings />
          <MyPageQuizOverview />
          <RecentMaterialStudy />
          <button type="button" onClick={handleLogout} disabled={loggingOut}>
            {loggingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
          {logoutError && <p role="alert" className="auth-error">{logoutError}</p>}
        </>}
        {state.status === 'unauthorized' && <>
          <h1>로그인이 필요합니다</h1>
          <Link to="/login">로그인으로 이동</Link>
        </>}
        {state.status === 'error' && <p role="alert" className="auth-error">{state.message}</p>}
      </section>
    </main>
  )
}
