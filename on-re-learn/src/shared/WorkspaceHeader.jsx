import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { logoutAccount } from '../features/auth/api/logoutAccount.js'
import './workspace.css'

// * 과목과 기록은 상단 메뉴에 두지 않고 홈과 과목 화면의 버튼으로 들어간다.
export default function WorkspaceHeader() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function logout() {
    if (busy) return
    setBusy(true); setError('')
    try { await logoutAccount(); navigate('/login') }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  return <header className="workspace-header"><nav aria-label="주요 메뉴">
    <NavLink to="/home">홈</NavLink>
    <div className="workspace-account"><NavLink to="/account">마이페이지</NavLink>
      <button type="button" disabled={busy} onClick={logout}>{busy ? '로그아웃 중…' : '로그아웃'}</button></div>
  </nav>{error && <p role="alert">{error}</p>}</header>
}
