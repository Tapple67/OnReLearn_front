import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { generateQuizSet } from '../quiz/api/quizSets.js'
import { getMaterialStats } from './api/getMaterialStats.js'
import './materialStats.css'

const typeLabels = { mcq: '객관식', tf: 'OX', short: '단답형' }
const purposeLabels = { GENERAL: '일반', WRONG_REVIEW: '오답 복습', WEAK_TOPIC: '약점 집중' }

// * Keep the material identity in the URL so a direct visit and refresh verify ownership again.
export default function MaterialStatsPage() {
  const [params] = useSearchParams()
  const materialId = params.get('materialId') || ''
  const returnQuery = new URLSearchParams()
  if (params.get('gradeId')) returnQuery.set('gradeId', params.get('gradeId'))
  if (params.get('subjectId')) returnQuery.set('subjectId', params.get('subjectId'))
  return <Stats key={materialId} materialId={materialId} returnTo={`/subject?${returnQuery}`} />
}

function Stats({ materialId, returnTo }) {
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [actionError, setActionError] = useState('')
  const generation = useRef(null)

  useEffect(() => {
    if (!materialId.trim()) return
    const controller = new AbortController()
    getMaterialStats(materialId, controller.signal).then((stats) => {
      if (!controller.signal.aborted) setState({ status: 'ready', stats })
    }).catch((error) => {
      // ! An authorization/read failure must not be rendered as empty statistics or retain prior data.
      if (!controller.signal.aborted) setState({ status: 'error', message: error.message, code: error.status })
    })
    return () => controller.abort()
  }, [materialId, revision])

  useEffect(() => () => generation.current?.abort(), [])

  const stats = state.stats
  const weakTopics = stats ? [...stats.weakTopics].sort((a, b) => {
    const wrongRate = (b.total ? b.wrong / b.total : 0) - (a.total ? a.wrong / a.total : 0)
    return wrongRate || b.wrong - a.wrong
  }).slice(0, 5) : []

  async function createWeakQuiz() {
    if (generation.current || weakTopics.length === 0) return
    const controller = new AbortController()
    generation.current = controller
    setCreating(true)
    setActionError('')
    try {
      const result = await generateQuizSet(materialId, {
        purpose: 'WEAK_TOPIC', sourceTopics: weakTopics.map((topic) => topic.topic), signal: controller.signal,
      })
      if (!controller.signal.aborted) navigate(`/quiz/take?${new URLSearchParams({ quizSetId: result.quizSetId })}`)
    } catch (error) {
      if (!controller.signal.aborted) setActionError(error.message || '약점 퀴즈를 생성하지 못했습니다.')
    } finally {
      if (generation.current === controller) generation.current = null
      if (!controller.signal.aborted) setCreating(false)
    }
  }

  return <main className="stats-page"><div className="stats-shell" aria-live="polite">
    <p className="stats-eyebrow">ON RE:LEARN</p><h1>학습 통계</h1>
    <Link to={returnTo}>과목으로 돌아가기</Link>
    {!materialId.trim() ? <p role="alert">자료를 선택해 주세요.</p> : <>
      {state.status === 'loading' && <p role="status">통계를 불러오는 중입니다.</p>}
      {state.status === 'error' && <p role="alert">{state.message}
        {state.code === 401 && <> <Link to="/login">로그인</Link></>}</p>}
      {state.status !== 'loading' && <button type="button" onClick={() => {
        generation.current?.abort()
        generation.current = null
        setCreating(false)
        setActionError('')
        setRevision((value) => value + 1)
      }}>통계 다시 조회</button>}
      {stats && <>
        <header className="stats-hero">
          <p>{stats.material.grade.year}-{stats.material.grade.term} · {stats.material.subjectName}</p>
          <h2>{stats.material.week}주차 · {stats.material.title}</h2>
          <p><strong>전체 정답률 {stats.summary.accuracy}%</strong> · {stats.understanding.label}</p>
          <p>{stats.understanding.message}</p>
        </header>
        <section className="stats-grid" aria-label="주요 지표">
          <Metric label="시도" value={stats.summary.totalAttempts} />
          <Metric label="최근 점수" value={stats.summary.latestScore} />
          <Metric label="평균 점수" value={stats.summary.averageScore} />
          <Metric label="정답/전체" value={`${stats.summary.totalCorrect}/${stats.summary.totalQuestions}`} />
        </section>
        <div className="stats-columns">
          <section className="stats-panel"><h3>퀴즈 흐름별 정답률</h3><dl>
            {Object.entries(purposeLabels).map(([key, label]) => <div key={key} className="stats-row">
              <dt>{label}</dt><dd>{stats.purposeStats[key].accuracy}% · {stats.purposeStats[key].correct}/{stats.purposeStats[key].total}</dd>
            </div>)}
          </dl></section>
          <section className="stats-panel"><h3>문제 유형별 정확도</h3><dl>
            {Object.entries(typeLabels).map(([key, label]) => <div key={key} className="stats-row">
              <dt>{label}</dt><dd>{stats.typeStats[key].correct}/{stats.typeStats[key].total} · {stats.typeStats[key].accuracy}%</dd>
            </div>)}
          </dl></section>
          <section className="stats-panel"><h3>최근 풀이 기록</h3>
            {stats.trend.length === 0 ? <p>제출 기록이 없습니다.</p> : <ol>
              {[...stats.trend].reverse().map((row, index) => <li key={row.attemptId}>
                최근 시도 {stats.trend.length - index}: {row.score}/{row.maxScore} ({row.accuracy}점)
              </li>)}
            </ol>}
          </section>
          <section className="stats-panel"><h3>약한 주제</h3>
            <button type="button" disabled={creating || weakTopics.length === 0} aria-busy={creating}
              onClick={createWeakQuiz}>{creating ? '생성 중...' : '약점 퀴즈'}</button>
            <p>객관식 5개, OX 3개, 단답형 2개를 생성합니다.</p>
            {creating && <p role="status">완료되면 새 퀴즈 풀이로 이동합니다. 화면을 떠나도 생성된 퀴즈는 목록에 남을 수 있습니다.</p>}
            {actionError && <p role="alert">{actionError}</p>}
            {weakTopics.length === 0 ? <p>반복 오답 주제가 아직 없습니다.</p> : <ul>
              {weakTopics.map((topic) => <li key={topic.topic}>{topic.topic} · {topic.accuracy}%
                <small>정답 {topic.correct} · 오답 {topic.wrong} · 총 {topic.total}</small></li>)}
            </ul>}
          </section>
          <section className="stats-panel"><h3>학습 추천</h3>
            {stats.recommendations.length === 0 ? <p>추천할 내용이 없습니다.</p> : <ul>
              {stats.recommendations.slice(0, 3).map((message, index) => <li key={index}>{message}</li>)}
            </ul>}
          </section>
        </div>
      </>}
    </>}
  </div></main>
}

function Metric({ label, value }) {
  return <dl className="stats-metric"><dt>{label}</dt><dd>{value}</dd></dl>
}
