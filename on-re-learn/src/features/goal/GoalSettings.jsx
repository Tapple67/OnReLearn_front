import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getGoal, goalFields, saveGoal } from './api/goals.js'
import QuizGoalProgress from './QuizGoalProgress.jsx'
import MaterialGoalProgress from './MaterialGoalProgress.jsx'

const labels = {
  dailyQuizGoal: '일일 퀴즈 목표',
  weeklyQuizGoal: '주간 퀴즈 목표',
  dailyMaterialGoal: '일일 자료 활동 목표',
  weeklyMaterialGoal: '주간 자료 활동 목표',
}
const toForm = (goal) => Object.fromEntries(goalFields.map((field) => [field, String(goal[field])]))

export default function GoalSettings() {
  const [state, setState] = useState({ status: 'loading' })
  const [form, setForm] = useState(null)
  const [confirmedGoal, setConfirmedGoal] = useState(null)
  const [progressVersion, setProgressVersion] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)
  const readRequest = useRef(null)
  const saveRequest = useRef(null)

  function load() {
    readRequest.current?.abort()
    const controller = new AbortController()
    readRequest.current = controller
    setState({ status: 'loading' })
    getGoal(controller.signal).then((goal) => {
      if (controller.signal.aborted) return
      setForm(toForm(goal))
      setConfirmedGoal(goal)
      setState({ status: 'ready' })
      setSaveError('')
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '목표를 불러오지 못했습니다.',
      })
    })
  }

  useEffect(() => {
    // * Fetch independently after account authentication; failed reads cannot become defaults.
    const controller = new AbortController()
    readRequest.current = controller
    getGoal(controller.signal).then((goal) => {
      if (controller.signal.aborted) return
      setForm(toForm(goal))
      setConfirmedGoal(goal)
      setState({ status: 'ready' })
    }).catch((error) => {
      if (!controller.signal.aborted) setState({
        status: error?.status === 401 ? 'unauthorized' : 'error',
        message: error instanceof Error ? error.message : '목표를 불러오지 못했습니다.',
      })
    })
    return () => {
      readRequest.current?.abort()
      saveRequest.current?.abort()
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (saveRequest.current || !form || state.status !== 'ready') return
    const values = {}
    for (const field of goalFields) {
      const raw = form[field]
      if (!/^\d+$/.test(raw)) {
        setSaveError('목표는 0 이상의 정수여야 합니다.')
        return
      }
      values[field] = Number(raw)
      if (!Number.isSafeInteger(values[field]) || values[field] > 2147483647) {
        setSaveError('목표는 0 이상 2147483647 이하의 정수여야 합니다.')
        return
      }
    }
    setSaveError('')
    setSaved(false)
    const controller = new AbortController()
    saveRequest.current = controller
    setSaving(true)
    try {
      const goal = await saveGoal(values, controller.signal)
      if (!controller.signal.aborted) {
        setForm(toForm(goal))
        setConfirmedGoal(goal)
        setProgressVersion((version) => version + 1)
        setSaved(true)
      }
    } catch (error) {
      if (!controller.signal.aborted) setSaveError(error instanceof Error ? error.message : '목표를 저장하지 못했습니다.')
    } finally {
      if (saveRequest.current === controller) saveRequest.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  return <section aria-label="목표 설정" className="goal-settings">
    <h2>목표 설정</h2>
    {state.status === 'loading' && <p>목표를 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <>
      <p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={load}>목표 다시 조회</button>
    </>}
    {state.status === 'ready' && form && <form onSubmit={submit}>
      {goalFields.map((field) => <label key={field} className="goal-field">
        <span>{labels[field]}</span>
        <input name={field} type="number" min="0" step="1" value={form[field]}
          disabled={saving} onChange={(event) => {
            setForm((current) => ({ ...current, [field]: event.target.value }))
            setSaved(false)
          }} />
      </label>)}
      <button type="submit" disabled={saving}>{saving ? '저장 중…' : '목표 저장'}</button>
      {saveError && <p role="alert" className="auth-error">{saveError}</p>}
      {saved && <p role="status">목표를 저장했습니다.</p>}
    </form>}
    {state.status === 'ready' && confirmedGoal && <QuizGoalProgress key={`quiz-${progressVersion}`} goal={confirmedGoal} />}
    {state.status === 'ready' && confirmedGoal && <MaterialGoalProgress key={`material-${progressVersion}`} goal={confirmedGoal} />}
  </section>
}
