import { useEffect, useRef, useState } from 'react'
import { updateMaterial } from './api/updateMaterial.js'
import Modal from '../../shared/Modal.jsx'

export default function MaterialEditor({ material, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(material.title)
  const [week, setWeek] = useState(String(material.week))
  const [state, setState] = useState({ status: 'idle' })
  const active = useRef(null)
  useEffect(() => () => active.current?.abort(), [])

  function open() {
    setTitle(material.title)
    setWeek(String(material.week))
    setState({ status: 'idle' })
    setEditing(true)
  }

  async function save(event) {
    event.preventDefault()
    if (active.current) return
    if (!title.trim() || title.trim().length > 255 || !/^[1-9]\d*$/.test(week)
      || !Number.isSafeInteger(Number(week)) || Number(week) > 2147483647) {
      setState({ status: 'error', message: '제목과 양의 정수 주차를 확인해 주세요.' })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setState({ status: 'pending' })
    try {
      // * 성공 후 목록을 다시 읽어 바뀐 주차 순서를 반영한다. 실패하면 입력값을 유지한다.
      await updateMaterial(material.id, { title: title.trim(), week: Number(week) }, controller.signal)
      if (!controller.signal.aborted) {
        setEditing(false)
        setState({ status: 'success' })
        onSaved()
      }
    } catch (error) {
      if (!controller.signal.aborted) setState({ status: 'error', message: error.message })
    } finally { if (active.current === controller) active.current = null }
  }

  if (!editing) return <>
    <button type="button" onClick={open}>수정</button>
    {state.status === 'success' && <span role="status">자료를 수정했습니다.</span>}
  </>
  return <Modal title="파일 수정" busy={state.status === 'pending'} onClose={() => setEditing(false)}><form onSubmit={save} aria-label={`${material.title} 수정`}>
    <label>제목 <input required maxLength={255} value={title} disabled={state.status === 'pending'}
      onChange={(event) => setTitle(event.target.value)} /></label>
    <label>주차 <input type="number" min="1" max="2147483647" step="1" required value={week}
      disabled={state.status === 'pending'} onChange={(event) => setWeek(event.target.value)} /></label>
    <button type="submit" disabled={state.status === 'pending'}>{state.status === 'pending' ? '저장 중...' : '수정 저장'}</button>
    <button type="button" disabled={state.status === 'pending'} onClick={() => setEditing(false)}>취소</button>
    {state.status === 'error' && <p role="alert" className="auth-error">{state.message}</p>}
  </form></Modal>
}
