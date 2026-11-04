import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { loginAccount } from './api/loginAccount.js'
import './auth.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function handleSubmit(event) {
    // * 서버가 쿠키를 발급한 뒤 보호된 학습 홈에서 인증 상태를 다시 조회한다.
    event.preventDefault()
    if (submitting) return
    setError('')
    if (!email || !password) {
      setError('이메일과 비밀번호를 모두 입력해 주세요.')
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setSubmitting(true)
    try {
      await loginAccount({ email, password }, controller.signal)
      if (!controller.signal.aborted) navigate('/home', { replace: true })
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof TypeError ? '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
          : cause instanceof Error ? cause.message : '로그인에 실패했습니다. 다시 시도해 주세요.')
      }
    } finally {
      if (!controller.signal.aborted) setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-left" aria-hidden="true" />
      <div className="auth-glow auth-glow-right" aria-hidden="true" />
      <section className="auth-card" aria-labelledby="login-title">
        <p className="auth-eyebrow">ON RE:LEARN</p>
        <h1 id="login-title">로그인</h1>
        <p className="auth-intro">가입한 이메일과 비밀번호로 로그인하세요.</p>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-email">이메일</label>
          <input id="login-email" type="email" autoComplete="email" value={email}
            onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="login-password">비밀번호</label>
          <input id="login-password" type="password" autoComplete="current-password" value={password}
            onChange={(event) => setPassword(event.target.value)} />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? '로그인 중…' : '로그인'}</button>
        </form>
        <p className="auth-footer">계정이 없나요? <Link to="/register">회원가입</Link></p>
      </section>
    </main>
  )
}
