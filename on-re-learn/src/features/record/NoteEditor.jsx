import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { getNote, saveNote } from './api/notes.js'

export default function NoteEditor({ materialId, page, onSaved }) {
  const [state, setState] = useState({ status: 'loading', content: '', saved: '', message: '' })
  const [revision, setRevision] = useState(0)
  const pending = useRef(null)
  const attempted = useRef(null)
  const dirty = state.content !== state.saved
  const blocker = useBlocker(dirty || state.status === 'saving')

  useEffect(() => {
    const controller = new AbortController()
    getNote(materialId, page, controller.signal).then((note) => {
      if (!controller.signal.aborted) setState({ status: 'ready', content: note?.content ?? '', saved: note?.content ?? '', message: '' })
    }).catch((error) => {
      if (!controller.signal.aborted) setState((current) => ({ ...current, status: 'load-error', message: error.message }))
    })
    return () => controller.abort()
  }, [materialId, page, revision])

  const save = useCallback(() => {
    if (pending.current) return pending.current
    if (!dirty) return Promise.resolve(true)
    const content = state.content
    setState((current) => ({ ...current, status: 'saving', message: '' }))
    pending.current = saveNote(materialId, page, content).then(() => {
      setState((current) => ({ ...current, status: 'ready', saved: content, message: '저장했습니다.' }))
      onSaved?.(page, content)
      return true
    }).catch((error) => {
      // ! 저장 실패 시 입력과 dirty 상태를 유지한다. 자동으로 다음 페이지로 이동하지 않는다.
      setState((current) => ({ ...current, status: 'ready', message: error.message }))
      return false
    }).finally(() => { pending.current = null })
    return pending.current
  }, [dirty, materialId, onSaved, page, state.content])

  useEffect(() => {
    if (blocker.state !== 'blocked') { attempted.current = null; return }
    if (attempted.current === blocker.location.key) return
    attempted.current = blocker.location.key
    void save().then((ok) => { if (ok) blocker.proceed() })
  }, [blocker, save])

  useEffect(() => {
    if (!dirty) return
    // ! 새로고침/탭 닫기는 비동기 저장 완료를 보장할 수 없어 브라우저 이탈 확인을 사용한다.
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return <section aria-label="페이지 메모" className="record-note">
    <div className="record-note-head"><h2>{page}쪽 메모</h2><button type="button" disabled={!dirty || state.status !== 'ready' || blocker.state === 'blocked'} onClick={() => void save()}>{state.status === 'saving' ? '저장 중…' : '저장'}</button></div>
    {state.status === 'loading' && <p>메모를 불러오는 중입니다.</p>}
    {state.status === 'load-error' ? <>
      <p role="alert">{state.message}</p>
      <button type="button" onClick={() => setRevision((value) => value + 1)}>메모 다시 불러오기</button>
    </> : <>
      <textarea id="page-note" aria-label={`${page}쪽 메모`} placeholder="어려운 점이나 궁금한 점을 적어 보세요." rows={10} value={state.content}
        disabled={state.status !== 'ready' || blocker.state === 'blocked'}
        onChange={(event) => setState((current) => ({ ...current, content: event.target.value, message: '' }))} />
      <p role="status">{state.message || (dirty ? '저장하지 않은 변경이 있습니다.' : '')}</p>
      <p>요약과 퀴즈를 만들 때 이 메모를 함께 봅니다.</p>
    </>}
    {blocker.state === 'blocked' && state.status !== 'saving' && <>
      <p>메모를 저장한 후 이동합니다.</p>
      <button type="button" onClick={() => void save().then((ok) => { if (ok) blocker.proceed() })}>저장 후 이동 다시 시도</button>
      <button type="button" onClick={() => blocker.reset()}>이동 취소</button>
    </>}
  </section>
}
