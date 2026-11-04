import { useState } from 'react'
import { NavLink, useNavigate, useSearchParams } from 'react-router'
import { logoutAccount } from '../features/auth/api/logoutAccount.js'
import './workspace.css'

export default function WorkspaceHeader() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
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
    <NavLink to="/home">홈</NavLink><NavLink to="/subject">과목</NavLink><NavLink to={`/record?${params}`}>기록</NavLink>
    <div className="workspace-account"><NavLink to="/account">마이페이지</NavLink>
      <button type="button" disabled={busy} onClick={logout}>{busy ? '로그아웃 중…' : '로그아웃'}</button></div>
  </nav>{error && <p role="alert">{error}</p>}</header>
}
