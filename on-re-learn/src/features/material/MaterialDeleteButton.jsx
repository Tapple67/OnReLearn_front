import { useEffect, useRef, useState } from 'react'
import { deleteMaterial } from './api/materialDeletion.js'
import Modal from '../../shared/Modal.jsx'

export default function MaterialDeleteButton({ materialId, title, retry = false, onFinished }) {
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const active = useRef(null)
  useEffect(() => () => active.current?.abort(), [])

  async function remove() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setPending(true)
    let message = '삭제를 완료했습니다.'
    let failed = false
    try { await deleteMaterial(materialId, controller.signal) }
    catch (error) { failed = true; message = error.message }
    finally {
      if (!controller.signal.aborted) {
        setPending(false)
        setConfirming(false)
        // ! 실패 응답도 DB 삭제 이후일 수 있으므로 자료와 미완료 목록을 모두 재조회한다.
        onFinished({ message, failed })
      }
      if (active.current === controller) active.current = null
    }
  }

  if (retry) return <button type="button" className="workspace-danger" disabled={pending} onClick={remove}>
    {pending ? '삭제 중...' : '파일 삭제 재시도'}
  </button>
  if (!confirming) return <button type="button" onClick={() => setConfirming(true)}>삭제</button>
  return <Modal title="파일 삭제" busy={pending} onClose={() => setConfirming(false)}>
    <span>“{title}” 자료와 PDF를 삭제할까요? 되돌릴 수 없습니다.</span>
    <button type="button" className="workspace-danger" disabled={pending} onClick={remove}>{pending ? '삭제 중...' : '삭제 확인'}</button>
    <button type="button" disabled={pending} onClick={() => setConfirming(false)}>취소</button>
  </Modal>
}
