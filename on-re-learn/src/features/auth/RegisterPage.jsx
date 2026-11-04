import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { registerAccount } from './api/registerAccount.js'
import { registrationError } from './registrationValidation.js'
import './auth.css'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function handleSubmit(event) {
    // * 입력을 먼저 확인하고 가입 성공 시 로그인 화면으로 이동한다.
    event.preventDefault()
    if (submitting) return
    setError('')
    const inputError = registrationError(email, password, passwordConfirm)
    if (inputError) {
      setError(inputError)
      return
    }

    const controller = new AbortController()
    pending.current = controller
    setSubmitting(true)
    try {
      await registerAccount({ email, password }, controller.signal)
      if (!controller.signal.aborted) navigate('/login')
    } catch (cause) {
      // * 이동하거나 화면을 닫아 취소한 요청의 오류는 표시하지 않는다.
      if (!controller.signal.aborted) {
        setError(cause instanceof TypeError ? '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
          : cause instanceof Error ? cause.message : '회원가입에 실패했습니다. 다시 시도해 주세요.')
      }
    } finally {
      if (!controller.signal.aborted) setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-left" aria-hidden="true" />
      <div className="auth-glow auth-glow-right" aria-hidden="true" />
      <section className="auth-card" aria-labelledby="register-title">
        <p className="auth-eyebrow">처음 오셨나요?</p>
        <h1 id="register-title">회원가입</h1>
        <p className="auth-intro">이메일과 비밀번호를 입력하면 바로 계정을 만들 수 있어요.</p>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="register-email">이메일</label>
          <input id="register-email" type="email" autoComplete="email" value={email}
            onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          <label htmlFor="register-password">비밀번호</label>
          <input id="register-password" type="password" autoComplete="new-password" value={password}
            onChange={(event) => setPassword(event.target.value)} placeholder="비밀번호를 입력해 주세요" />
          <label htmlFor="register-confirm">비밀번호 확인</label>
          <input id="register-confirm" type="password" autoComplete="new-password" value={passwordConfirm}
            onChange={(event) => setPasswordConfirm(event.target.value)} placeholder="비밀번호를 다시 입력해 주세요" />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? '가입 중…' : '계정 만들기'}</button>
        </form>
        <p className="auth-footer">이미 계정이 있나요? <Link to="/login">로그인</Link></p>
      </section>
    </main>
  )
}
