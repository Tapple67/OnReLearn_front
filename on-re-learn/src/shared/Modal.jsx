import { useEffect, useId, useRef } from 'react'

export default function Modal({ title, busy = false, onClose, children, size = 'default' }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close() }, [])
  return <dialog ref={ref} className={`workspace-modal${size === 'reading' ? ' workspace-modal--reading' : ''}`} aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <header><h2 id={id}>{title}</h2><button type="button" aria-label="닫기" disabled={busy} onClick={onClose}>×</button></header>
    {size === 'reading' ? <div className="workspace-modal-reading-body">{children}</div> : children}
  </dialog>
}
