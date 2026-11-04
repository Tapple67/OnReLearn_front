import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getMyPageQuiz } from './api/myPage.js'

function read(controller, setState) {
  getMyPageQuiz(controller.signal).then((quiz) => {
    if (!controller.signal.aborted) setState({ status: 'ready', quiz })
  }).catch((error) => {
    if (!controller.signal.aborted) setState({
      status: error?.status === 401 ? 'unauthorized' : 'error',
      message: error instanceof Error ? error.message : '퀴즈 성과를 불러오지 못했습니다.',
    })
  })
}

export default function MyPageQuizOverview() {
  const [state, setState] = useState({ status: 'loading' })
  const request = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    read(controller, setState)
    return () => controller.abort()
  }, [])

  function retry() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState({ status: 'loading' })
    read(controller, setState)
  }

  const quiz = state.quiz
  return <section aria-label="퀴즈 학습 성과" className="mypage-quiz-overview">
    <h2>퀴즈 학습 성과</h2>
    {state.status === 'loading' && <p>퀴즈 성과를 불러오고 있습니다.</p>}
    {state.status === 'unauthorized' && <p role="alert">로그인이 필요합니다. <Link to="/login">로그인으로 이동</Link></p>}
    {state.status === 'error' && <>
      <p role="alert" className="auth-error">{state.message}</p>
      <button type="button" onClick={retry}>퀴즈 성과 다시 조회</button>
    </>}
    {state.status === 'ready' && quiz && <>
      <p>완료한 퀴즈 {quiz.totalQuizCount}회 · 채점된 답안 정확도 {quiz.accuracy}%</p>
      {quiz.totalQuizCount === 0 && <p>완료한 퀴즈가 아직 없습니다.</p>}
      <h3>과목별 성과</h3>
      {quiz.subjectStats.length === 0 ? <p>등록된 과목이 없습니다.</p> : <ul>
        {quiz.subjectStats.map((subject, index) => <li key={`${index}-${subject.name}`}>
          {subject.name}: {subject.rate}%
        </li>)}
      </ul>}
      <h3>최근 7일 퀴즈 점수율</h3>
      <ul className="mypage-quiz-chart">
        {quiz.chartData.map((day, index) => <li key={`${index}-${day.label}`}>
          <span>{day.label}</span>
          <progress value={Math.min(day.rate, 100)} max="100" aria-label={`${day.label} 퀴즈 점수율`} />
          <span>{day.rate}%</span>
        </li>)}
      </ul>
      <h3>최근 퀴즈 기록</h3>
      {quiz.recentItems.length === 0 ? <p>최근 퀴즈 기록이 없습니다.</p> : <ul>
        {quiz.recentItems.map((item, index) => <li key={`${index}-${item.createdAt}`}>
          {item.title} · {item.right} · {item.date}
        </li>)}
      </ul>}
      <h3>퀴즈 학습 기록</h3>
      {quiz.studyRecords.length === 0 ? <p>학습 기록이 없습니다.</p> : <ul>
        {quiz.studyRecords.map((item, index) => <li key={`${index}-${item.createdAt}`}>
          {item.title} · {item.right} · {item.date}
        </li>)}
      </ul>}
      <button type="button" onClick={retry}>퀴즈 성과 새로고침</button>
    </>}
  </section>
}
